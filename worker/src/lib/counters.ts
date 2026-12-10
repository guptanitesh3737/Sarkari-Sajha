// Batched Firestore counters for hot public paths (vacancy views, apply clicks, searches, daily totals).
// Each hit is added to an isolate-local CounterBatch; pending increments are committed together:
//  - on a later hit once the oldest pending increment is FLUSH_AFTER_MS old (≈ once a minute under
//    steady traffic, one write per touched document), or
//  - by a background timer (`waitUntil`, ≤30 s allowed after the response) ~20-25 s after the
//    isolate goes quiet, so a lone burst is not left in memory until eviction.
// Counts are approximate: a crash/eviction loses at most the pending deltas.
import { waitUntil } from 'cloudflare:workers';
import type { Env } from '../env';
import { batchWrite, wIncrement } from './firestore';
import { CounterBatch, type PendingWrite } from './counter-batch';

export const FLUSH_AFTER_MS = 60_000;
const IDLE_TIMER_MS = 25_000;
const TIMER_REARM_MS = 5_000;

const batch = new CounterBatch();
let lastEnv: Env | null = null;
let lastHit = 0;
let timerArmedAt = 0;
let flushing: Promise<void> | null = null;

function background(p: Promise<unknown>): void {
  const safe = p.catch((e) => console.warn('[counters] flush failed', String(e).slice(0, 200)));
  try {
    waitUntil(safe);
  } catch {
    /* outside a request (tests): the promise still runs */
  }
}

async function commit(env: Env, writes: PendingWrite[]): Promise<void> {
  if (!writes.length) return;
  try {
    await batchWrite(env, writes.map((w) => wIncrement(env, w.path, w.inc, w.extra as Record<string, any>)));
  } catch (e) {
    batch.restore(writes);
    throw e;
  }
}

/** Write every pending increment now (one Firestore commit). */
export function flushCounters(env: Env | null = lastEnv): Promise<void> {
  if (!env || flushing) return flushing || Promise.resolve();
  const writes = batch.drain(Date.now(), 0);
  if (!writes.length) return Promise.resolve();
  flushing = commit(env, writes).finally(() => { flushing = null; });
  return flushing;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Queue increments for a document. Never waits on Firestore. */
export function bumpCounter(env: Env, path: string, inc: Record<string, number>, extra: Record<string, unknown> = {}): void {
  const now = Date.now();
  lastEnv = env;
  lastHit = now;
  if (!batch.add(path, inc, extra, now)) {
    // Batch full (a flood of distinct docs): write this one directly.
    background(commit(env, [{ path, inc, extra, since: now }]));
    return;
  }
  const oldest = batch.oldest();
  if (oldest !== null && now - oldest >= FLUSH_AFTER_MS) {
    background(flushCounters(env));
  }
  // Idle timer: armed at most every TIMER_REARM_MS, so the last hit of a burst always has one
  // firing ≥20 s after it; it flushes only if no hit arrived meanwhile (else a later timer or hit will).
  if (now - timerArmedAt >= TIMER_REARM_MS) {
    timerArmedAt = now;
    background(sleep(IDLE_TIMER_MS).then(() => {
      if (Date.now() - lastHit < IDLE_TIMER_MS - TIMER_REARM_MS) return;
      return flushCounters(env);
    }));
  }
}

/** Increments for `path` not yet written by this isolate (add to cached totals for display). */
export const pendingCounter = (path: string): Record<string, number> => batch.peek(path);

/** Drop pending increments for a deleted document. */
export const discardCounter = (path: string): void => batch.discard(path);
