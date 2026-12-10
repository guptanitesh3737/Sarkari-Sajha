// Tiny JSON key/value store on top of the Workers Cache API (`caches.default`).
// Free and unmetered, but per data centre, best-effort (entries may be evicted any time) and not
// atomic. It is a no-op on *.workers.dev, in `wrangler dev` without a zone and in Node tests, where
// every call resolves to null / does nothing. No 'cloudflare:workers' import, so it loads under tsx.

/** Synthetic origin for keys. The Worker cache is keyed by path, not host, so this never collides with real routes. */
const ORIGIN = 'https://edge-store.internal';

export function edgeStore(): Cache | null {
  try {
    return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default ?? null;
  } catch {
    return null;
  }
}

export const edgeStoreUrl = (ns: string, key: string) => `${ORIGIN}/${ns}/${encodeURIComponent(key)}`;

/** Read a JSON value (null when missing, expired, or the Cache API is unavailable). */
export async function edgeGet<T>(ns: string, key: string): Promise<T | null> {
  const cache = edgeStore();
  if (!cache) return null;
  try {
    const hit = await cache.match(edgeStoreUrl(ns, key));
    return hit ? ((await hit.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Store a JSON value for `ttlSec` seconds in this data centre. Never throws. */
export async function edgePut(ns: string, key: string, value: unknown, ttlSec: number): Promise<void> {
  const cache = edgeStore();
  if (!cache) return;
  try {
    await cache.put(
      edgeStoreUrl(ns, key),
      new Response(JSON.stringify(value), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.max(1, Math.ceil(ttlSec))}` },
      }),
    );
  } catch {
    /* best effort */
  }
}

export async function edgeDelete(ns: string, key: string): Promise<void> {
  const cache = edgeStore();
  if (!cache) return;
  await cache.delete(edgeStoreUrl(ns, key)).catch(() => false);
}
