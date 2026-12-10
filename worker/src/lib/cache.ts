// Caching for public, non-user-specific data. Layers, fastest first:
//  1. Edge (Cache API, `caches.default`): whole JSON responses of public GET routes, per data centre.
//     See `edgeCache()`. Note: the Cache API only works when the Worker is reached through a custom
//     domain or route; on *.workers.dev it is a no-op and the layers below still apply.
//  2. Isolate memory: short-lived copy of computed values.
//  3. Data-centre value store (Cache API via edge-store.ts): computed values while fresh (`ttlSec`),
//     shared by the isolates of one data centre. Free and unmetered, so written on every refresh.
//  4. KV (global), only for `swr` values: a long-lived copy served stale to cold isolates while a
//     background refresh runs, so they never wait for Firestore. KV Free allows just 1,000
//     writes/day, so each key is written at most once per KV_WRITE_EVERY_MS per isolate, never per
//     request. Values without `swr` are never written to KV.
// Admin writes call `invalidate()`, which clears memory, this data centre's copies and KV.
import type { Context, MiddlewareHandler } from 'hono';
import { waitUntil } from 'cloudflare:workers';
import type { AppEnv, Env } from '../env';
import { edgeDelete, edgeGet, edgePut, edgeStore } from './edge-store';

type MemEntry = { data: unknown; exp: number; staleUntil: number };
const mem = new Map<string, MemEntry>();
const inflight = new Map<string, Promise<unknown>>();
/** Shape stored in the data-centre value store and KV: data, fresh-until (ms), KV write time (ms). */
type Stored<T> = { d: T; f: number; w?: number };

/** Minimum gap between KV writes of one key from one isolate (KV Free: 1,000 writes/day in total). */
const KV_WRITE_EVERY_MS = 15 * 60_000;
/** Last known KV write time per key (ours, or read back from KV's `w`). */
const kvWrittenAt = new Map<string, number>();
/** Keys this isolate has cached with / without `swr` (decides whether invalidate() must touch KV). */
const kvKeys = new Set<string>();
const memOnlyKeys = new Set<string>();
/** Per-user-action invalidations (quiz leaderboards) that are never swr: skip KV deletes for them. */
const NEVER_KV = /^quiz:lbe?:/;
const VALUE_NS = 'vc';

export interface CacheOpts {
  /**
   * Seconds past `ttlSec` during which a stale copy may still be returned immediately while a
   * fresh one is computed in the background. Only for data where brief staleness is harmless
   * (public lists); admin writes still `invalidate()` it at once.
   */
  swr?: number;
}

/** Run a promise after the response is sent (no-op wrapper outside the Workers runtime). */
function background(p: Promise<unknown>): void {
  const safe = p.catch((e) => console.warn('[cache] background refresh failed', String(e).slice(0, 200)));
  try {
    waitUntil(safe);
  } catch {
    /* not inside a request (tests): the promise still runs */
  }
}

function remember(key: string, data: unknown, exp: number, staleUntil: number, now = Date.now()) {
  mem.set(key, { data, exp, staleUntil });
  if (mem.size > 200) for (const [k, v] of mem) if (Math.max(v.exp, v.staleUntil) < now) mem.delete(k);
}

/**
 * Compute (or adopt a fresh copy another isolate of this data centre just stored), then store in
 * memory + data-centre store (+ KV for swr keys, throttled). Concurrent callers share one computation.
 */
function refresh<T>(env: Env, key: string, ttlSec: number, swrSec: number, produce: () => Promise<T>, checkEdge: boolean): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = (async () => {
    if (checkEdge) {
      const e = await edgeGet<Stored<T>>(VALUE_NS, key);
      const t = Date.now();
      if (e && typeof e.f === 'number' && e.f > t && e.d !== undefined) {
        remember(key, e.d, e.f, e.f + swrSec * 1000, t);
        return e.d;
      }
    }
    const data = await produce();
    const now = Date.now();
    const fresh = now + ttlSec * 1000;
    remember(key, data, fresh, fresh + swrSec * 1000, now);
    const json: Stored<T> = { d: data, f: fresh };
    const jobs: Promise<unknown>[] = [edgePut(VALUE_NS, key, json, ttlSec)];
    if (env.CACHE && swrSec > 0 && now - (kvWrittenAt.get(key) || 0) >= KV_WRITE_EVERY_MS) {
      kvWrittenAt.set(key, now);
      jobs.push(env.CACHE.put(`cs:${key}`, JSON.stringify({ ...json, w: now }), { expirationTtl: Math.max(60, ttlSec + swrSec) }).catch(() => {}));
    }
    await Promise.all(jobs);
    return data;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Get-or-compute a JSON value cached for `ttlSec`. Never writes KV per request (see header). */
export async function cached<T>(env: Env, key: string, ttlSec: number, produce: () => Promise<T>, opts: CacheOpts = {}): Promise<T> {
  const swr = Math.max(0, opts.swr || 0);
  if (swr) kvKeys.add(key);
  else if (memOnlyKeys.size < 1000) memOnlyKeys.add(key);
  const now = Date.now();
  const m = mem.get(key);
  if (m && m.exp > now) return m.data as T;
  if (m && swr && m.staleUntil > now) {
    background(refresh(env, key, ttlSec, swr, produce, true));
    return m.data as T;
  }

  // A fresh copy computed by another isolate in this data centre (free, no KV / Firestore).
  if (!inflight.has(key)) {
    const e = await edgeGet<Stored<T>>(VALUE_NS, key);
    if (e && typeof e.f === 'number' && e.f > now && e.d !== undefined) {
      remember(key, e.d, e.f, e.f + swr * 1000, now);
      return e.d;
    }
  }

  if (env.CACHE && swr) {
    const kv = await env.CACHE.get<Stored<T>>(`cs:${key}`, 'json').catch(() => null);
    if (kv && typeof kv.f === 'number' && kv.d !== undefined) {
      if (typeof kv.w === 'number') kvWrittenAt.set(key, Math.max(kvWrittenAt.get(key) || 0, kv.w));
      if (kv.f > now) {
        remember(key, kv.d, Math.min(kv.f, now + Math.min(ttlSec, 30) * 1000), kv.f + swr * 1000, now);
        return kv.d;
      }
      // Stale but within the KV lifetime: answer now, refresh behind the response.
      remember(key, kv.d, 0, now + swr * 1000, now);
      background(refresh(env, key, ttlSec, swr, produce, false));
      return kv.d;
    }
  }
  return refresh(env, key, ttlSec, swr, produce, false);
}

/** Convenience: cached JSON response with public Cache-Control header. */
export async function cachedJson<T>(c: Context<AppEnv>, key: string, ttlSec: number, produce: () => Promise<T>): Promise<Response> {
  const data = await cached(c.env, key, ttlSec, produce);
  c.header('Cache-Control', `public, max-age=${Math.min(ttlSec, 300)}`);
  return c.json(data as any);
}

// ------------------------------------------------------------------ edge (Cache API) layer

/** Public route groups cached at the edge, and which value-cache keys feed each of them. */
export type EdgeGroup = 'vacancies' | 'announcements' | 'syllabus' | 'quizzes' | 'exam-profiles' | 'quiz-categories';
const GROUP_OF_KEY: [RegExp, EdgeGroup][] = [
  [/^vacancies:/, 'vacancies'],
  [/^announcements:/, 'announcements'],
  [/^syllabus:/, 'syllabus'],
  [/^quiz:(sets|qindex)/, 'quizzes'],
  [/^quiz:exam-profiles/, 'exam-profiles'],
  [/^quiz:categories/, 'quiz-categories'],
];
/** Edge cache keys this isolate stored, per group, so `invalidate()` can purge them (bounded). */
const edgeKeys = new Map<EdgeGroup, Set<string>>();

const edgeCacheStore = edgeStore;

/** Same URL regardless of query-parameter order; no headers, so the key never carries a user's token. */
function edgeKey(url: string): string {
  const u = new URL(url);
  u.searchParams.sort();
  u.hash = '';
  return u.toString();
}

/**
 * Edge-cache a public GET route for `ttlSec` seconds (per Cloudflare data centre) and send
 * `browser` as the response's Cache-Control. Only for routes whose response is the same for every
 * caller. Skipped for: admin views (`includeUnpublished`), requests asking for fresh data
 * (Cache-Control: no-cache / no-store, which `fetch(..., { cache: 'no-store' })` sends), and any
 * response that is not a plain 200 or that sets a cookie / private caching.
 */
export function edgeCache(group: EdgeGroup, ttlSec: number, browser: string): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const cache = edgeCacheStore();
    const req = c.req.raw;
    const reqCc = (req.headers.get('cache-control') || '') + ' ' + (req.headers.get('pragma') || '');
    if (!cache || req.method !== 'GET' || /no-cache|no-store/i.test(reqCc) || c.req.query('includeUnpublished') === 'true') {
      await next();
      return;
    }
    const key = edgeKey(req.url);
    const hit = await cache.match(key).catch(() => undefined);
    if (hit) {
      const res = new Response(hit.body, hit);
      res.headers.set('Cache-Control', browser);
      res.headers.set('X-Edge-Cache', 'HIT');
      return res;
    }

    await next();
    const res = c.res;
    const resCc = res.headers.get('cache-control') || '';
    if (res.status !== 200 || res.headers.has('set-cookie') || /private|no-store/i.test(resCc)) return;

    const stored = new Response(res.clone().body, res);
    stored.headers.set('Cache-Control', `public, max-age=${ttlSec}`);
    stored.headers.delete('X-Edge-Cache');
    c.executionCtx.waitUntil(cache.put(key, stored).catch(() => {}));
    let set = edgeKeys.get(group);
    if (!set) edgeKeys.set(group, (set = new Set()));
    if (set.size >= 100) set.delete(set.values().next().value as string);
    set.add(key);

    c.res = new Response(res.body, res);
    c.res.headers.set('Cache-Control', browser);
    c.res.headers.set('X-Edge-Cache', 'MISS');
  };
}

/** Purge this data centre's edge copies of a group (other data centres expire by their short TTL). */
async function purgeEdge(group: EdgeGroup): Promise<void> {
  const cache = edgeCacheStore();
  const set = edgeKeys.get(group);
  if (!cache || !set || !set.size) return;
  const keys = [...set];
  set.clear();
  await Promise.all(keys.map((k) => cache.delete(k).catch(() => false)));
}

/**
 * Drop a cached entry (call after admin writes): memory, this data centre's value copy, matching edge
 * responses, and the KV copy (KV delete only for keys that may be in KV, so frequent per-user
 * invalidations such as quiz leaderboards cost no KV operations). Other data centres' value copies
 * expire within their `ttlSec`.
 */
export async function invalidate(env: Env, key: string): Promise<void> {
  mem.delete(key);
  kvWrittenAt.delete(key);
  const mayBeInKv = kvKeys.has(key) || (!memOnlyKeys.has(key) && !NEVER_KV.test(key));
  await Promise.all([
    edgeDelete(VALUE_NS, key),
    mayBeInKv ? env.CACHE?.delete(`cs:${key}`).catch(() => {}) : undefined,
  ]);
  const group = GROUP_OF_KEY.find(([re]) => re.test(key))?.[1];
  if (group) await purgeEdge(group);
}
