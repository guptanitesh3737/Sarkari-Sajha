// Free-tier limiter + counter batching. Run: npx tsx --test tests/unit/ratelimit.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRate } from '../../worker/src/lib/ratelimit';
import { createLimiter, type SharedCounter } from '../../worker/src/lib/rate-core';
import { CounterBatch } from '../../worker/src/lib/counter-batch';

/** Env with a KV binding that fails the test if the limiter ever touches it. */
const forbiddenKv = new Proxy({}, { get: () => () => { throw new Error('KV must not be used by the rate limiter'); } });
const env = { CACHE: forbiddenKv } as any;

test('checkRate: no Cache API -> memory limiter, never touches KV', async () => {
  assert.equal((globalThis as any).caches, undefined);
  const key = `t1-${Math.random()}`;
  for (let i = 0; i < 5; i++) assert.equal(await checkRate(env, key, 5, 60), true, `hit ${i + 1} allowed`);
  assert.equal(await checkRate(env, key, 5, 60), false, '6th hit blocked');
  assert.equal(await checkRate(env, key, 5, 60), false, 'stays blocked');
  // Separate keys are independent.
  assert.equal(await checkRate(env, `${key}-other`, 5, 60), true);
});

test('limiter: window rolls over', async () => {
  let now = 1_000_000;
  const lim = createLimiter({ now: () => now });
  assert.equal(await lim('k', 2, 10), true);
  assert.equal(await lim('k', 2, 10), true);
  assert.equal(await lim('k', 2, 10), false);
  now += 10_000;
  assert.equal(await lim('k', 2, 10), true, 'new window resets the count');
});

test('limiter: shared counter is consulted, and skipped once over the limit locally', async () => {
  const store = new Map<string, number>();
  let gets = 0, puts = 0;
  const shared: SharedCounter = {
    get: async (k) => { gets++; return store.get(k) ?? null; },
    put: async (k, n) => { puts++; store.set(k, n); },
  };
  const now = 5_000_000;
  const a = createLimiter({ shared: () => shared, now: () => now });
  const b = createLimiter({ shared: () => shared, now: () => now }); // a second isolate
  assert.equal(await a('ip', 3, 60), true);
  assert.equal(await b('ip', 3, 60), true);
  assert.equal(await a('ip', 3, 60), true);
  assert.equal(await b('ip', 3, 60), false, 'isolate b sees isolate a hits via the shared store');
  const before = gets;
  assert.equal(await b('ip', 3, 60), false);
  assert.equal(gets, before, 'no shared read once this isolate is over the limit');
  assert.equal(puts, 3, 'denied hits are not written');
});

test('limiter: failing shared store fails open to memory', async () => {
  const broken: SharedCounter = { get: async () => { throw new Error('down'); }, put: async () => { throw new Error('down'); } };
  const lim = createLimiter({ shared: () => broken });
  assert.equal(await lim('x', 1, 60), true);
  assert.equal(await lim('x', 1, 60), false);
  const throwing = createLimiter({ shared: () => { throw new Error('no caches'); } });
  assert.equal(await throwing('y', 1, 60), true);
});

test('limiter: memory stays bounded under many distinct keys', async () => {
  const lim = createLimiter({ maxKeys: 100 });
  for (let i = 0; i < 1000; i++) await lim(`ip-${i}`, 10, 60);
  assert.ok(lim.size() <= 100, `size ${lim.size()}`);
});

test('CounterBatch: many hits on one doc become one pending write', () => {
  const b = new CounterBatch();
  for (let i = 0; i < 50; i++) b.add('vacancy_stats/v1', { views: 1 }, { lastAt: `t${i}` }, 1000 + i);
  b.add('vacancy_stats/v2', { views: 1, applyClicks: 1 }, {}, 1100);
  b.add('analytics_daily/2026-12-11', { views: 51 }, { date: '2026-12-11' }, 1000);
  assert.deepEqual(b.peek('vacancy_stats/v1'), { views: 50 });
  assert.equal(b.size, 3);
  const writes = b.drain(2000);
  assert.equal(writes.length, 3, 'one write per document');
  const v1 = writes.find((w) => w.path === 'vacancy_stats/v1')!;
  assert.deepEqual(v1.inc, { views: 50 });
  assert.equal(v1.extra.lastAt, 't49', 'latest extra fields win');
  assert.equal(b.size, 0);
  assert.deepEqual(b.peek('vacancy_stats/v1'), {});
});

test('CounterBatch: drain honours minimum age; restore merges after a failed flush', () => {
  const b = new CounterBatch();
  b.add('a', { views: 2 }, {}, 0);
  b.add('b', { views: 1 }, {}, 50_000);
  const due = b.drain(60_000, 60_000);
  assert.deepEqual(due.map((w) => w.path), ['a']);
  b.add('a', { views: 1 }, {}, 61_000);
  b.restore(due); // flush failed
  assert.deepEqual(b.peek('a'), { views: 3 });
  assert.equal(b.oldest(), 0);
});

test('CounterBatch: zero increments are dropped, discard and size cap work', () => {
  const b = new CounterBatch(2);
  b.add('z', { views: 0 }, {}, 0);
  assert.equal(b.drain(1).length, 0);
  assert.equal(b.add('p', { views: 1 }), true);
  assert.equal(b.add('q', { views: 1 }), true);
  assert.equal(b.add('r', { views: 1 }), false, 'full');
  assert.equal(b.add('p', { views: 1 }), true, 'existing doc still accepted');
  b.discard('p');
  assert.deepEqual(b.peek('p'), {});
});
