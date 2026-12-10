// Fixed-window rate limiter core, free-tier friendly: ZERO KV / Firestore writes.
//  - Per-isolate memory counters decide alone once an isolate has seen `limit` hits (no I/O at all).
//  - An optional shared counter (the Cache API in production, see ratelimit.ts) lets isolates in the
//    same data centre see each other's hits. It is best-effort: reads/writes are not atomic, so a
//    burst spread over many isolates can slightly exceed the limit. Any failure fails open to memory.
// Pure module (no 'cloudflare:workers' import) so it can be unit-tested under Node.

export interface SharedCounter {
  get(key: string): Promise<number | null>;
  put(key: string, n: number, ttlSec: number): Promise<void>;
}

export interface LimiterOpts {
  /** Shared store factory; return null when unavailable (memory only). */
  shared?: () => SharedCounter | null;
  now?: () => number;
  /** Soft cap on remembered windows before expired ones are pruned. */
  maxKeys?: number;
}

export type Limiter = ((key: string, limit: number, windowSec: number) => Promise<boolean>) & { size(): number; reset(): void };

export function createLimiter(opts: LimiterOpts = {}): Limiter {
  const mem = new Map<string, { n: number; reset: number }>();
  const maxKeys = opts.maxKeys ?? 5000;
  const clock = opts.now ?? Date.now;

  const check = async (key: string, limit: number, windowSec: number): Promise<boolean> => {
    const now = clock();
    const winMs = Math.max(1, windowSec) * 1000;
    const win = Math.floor(now / winMs);
    const k = `${key}:${win}`;
    let e = mem.get(k);
    if (!e) {
      if (mem.size >= maxKeys) {
        for (const [kk, v] of mem) if (v.reset <= now) mem.delete(kk);
        // Still full (a flood of distinct keys): drop the oldest entries rather than grow forever.
        if (mem.size >= maxKeys) for (const kk of [...mem.keys()].slice(0, Math.ceil(maxKeys / 4))) mem.delete(kk);
      }
      e = { n: 0, reset: (win + 1) * winMs };
      mem.set(k, e);
    }
    // Already over the limit in this isolate: deny without touching any store.
    if (e.n >= limit) {
      e.n++;
      return false;
    }

    let store: SharedCounter | null = null;
    try {
      store = opts.shared?.() ?? null;
    } catch {
      store = null;
    }
    let shared: number | null = null;
    if (store) {
      try {
        shared = await store.get(k);
      } catch {
        shared = null;
      }
    }
    const n = Math.max(e.n, Number.isFinite(shared as number) ? Number(shared) : 0) + 1;
    e.n = Math.max(e.n, n); // another request may have advanced it while we awaited
    if (n > limit) return false;
    if (store) {
      const ttl = Math.max(1, Math.ceil((e.reset - now) / 1000));
      try {
        await store.put(k, n, ttl);
      } catch {
        /* fail open */
      }
    }
    return true;
  };

  return Object.assign(check, { size: () => mem.size, reset: () => mem.clear() });
}
