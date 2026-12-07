// JSON response caching for public lists: isolate memory (short) + KV (shared) with TTL.
import type { Context } from 'hono';
import type { AppEnv, Env } from '../env';

const mem = new Map<string, { data: unknown; exp: number }>();

/** Get-or-compute a JSON value cached for `ttlSec` (KV minimum TTL is 60s; memory layer honours exact ttl). */
export async function cached<T>(env: Env, key: string, ttlSec: number, produce: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const m = mem.get(key);
  if (m && m.exp > now) return m.data as T;

  if (env.CACHE) {
    const kv = await env.CACHE.get<T>(`c:${key}`, 'json').catch(() => null);
    if (kv !== null && kv !== undefined) {
      mem.set(key, { data: kv, exp: now + Math.min(ttlSec, 30) * 1000 });
      return kv;
    }
  }
  const data = await produce();
  mem.set(key, { data, exp: now + ttlSec * 1000 });
  if (mem.size > 200) for (const [k, v] of mem) if (v.exp < now) mem.delete(k);
  if (env.CACHE) await env.CACHE.put(`c:${key}`, JSON.stringify(data), { expirationTtl: Math.max(60, ttlSec) }).catch(() => {});
  return data;
}

/** Convenience: cached JSON response with public Cache-Control header. */
export async function cachedJson<T>(c: Context<AppEnv>, key: string, ttlSec: number, produce: () => Promise<T>): Promise<Response> {
  const data = await cached(c.env, key, ttlSec, produce);
  c.header('Cache-Control', `public, max-age=${Math.min(ttlSec, 300)}`);
  return c.json(data as any);
}

/** Drop a cached entry (call after admin writes). */
export async function invalidate(env: Env, key: string): Promise<void> {
  mem.delete(key);
  await env.CACHE?.delete(`c:${key}`).catch(() => {});
}
