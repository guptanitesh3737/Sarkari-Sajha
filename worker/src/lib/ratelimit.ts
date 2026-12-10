// Best-effort rate limiting with ZERO KV writes (KV Free allows only 1,000 writes/day).
// Counters live in isolate memory, shared per data centre through the Cache API when it is
// available (custom domain); on *.workers.dev / in tests it is memory-only. See rate-core.ts.
import type { MiddlewareHandler } from 'hono';
import type { AppEnv, Env } from '../env';
import { incrementDoc } from './firestore';
import { edgeGet, edgePut, edgeStore } from './edge-store';
import { createLimiter, type SharedCounter } from './rate-core';

const cacheCounter: SharedCounter = {
  get: async (key) => {
    const v = await edgeGet<{ n: number }>('rl', key);
    return v && typeof v.n === 'number' ? v.n : null;
  },
  put: (key, n, ttlSec) => edgePut('rl', key, { n }, ttlSec),
};

const limiter = createLimiter({ shared: () => (edgeStore() ? cacheCounter : null) });

/** Fixed-window counter. Returns true if the request is allowed. (`env` kept for API compatibility.) */
export async function checkRate(_env: Env, key: string, limit: number, windowSec: number): Promise<boolean> {
  return limiter(`rl:${key}`, limit, windowSec);
}

/** Middleware: limit per user uid (if signed in) else per client IP. */
export const rateLimit = (limit: number, windowSec: number, name = 'api'): MiddlewareHandler<AppEnv> => async (c, next) => {
  const who = c.var.user?.uid || c.req.header('CF-Connecting-IP') || 'anon';
  if (!(await checkRate(c.env, `${name}:${who}`, limit, windowSec))) {
    return c.json({ error: 'Too many requests. Please slow down.' }, 429);
  }
  await next();
};

export const todayIso = () => new Date().toISOString().slice(0, 10);

/** `${uid}_${day}` keys already known to be over the cap in this isolate: refused without a Firestore write. */
const overCap = new Set<string>();

/** Increment today's AI usage for uid and report whether it is within the cap (1 Firestore write per allowed call). */
export async function checkAiDailyCap(env: Env, uid: string): Promise<{ ok: boolean; count: number; limit: number }> {
  const limit = Number(env.AI_DAILY_LIMIT || 50);
  const day = todayIso();
  const id = `${uid}_${day}`;
  if (overCap.has(id)) return { ok: false, count: limit + 1, limit };
  const r = await incrementDoc(env, `ai_usage/${id}`, { count: 1 }, { userId: uid, date: day, updatedAt: new Date().toISOString() });
  if (r.count > limit) {
    if (overCap.size > 5000) overCap.clear();
    overCap.add(id);
  }
  return { ok: r.count <= limit, count: r.count, limit };
}

/** Middleware (use AFTER requireUser): 429 `{error, limit, status}` once the daily AI cap is exceeded. */
export const aiDailyCap: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.var.user;
  if (!user) return c.json({ error: 'Please sign in to continue.' }, 401);
  const { ok, limit } = await checkAiDailyCap(c.env, user.uid);
  if (!ok) {
    return c.json({ error: `Daily AI limit of ${limit} requests reached. Please try again tomorrow.`, limit, status: 429 }, 429);
  }
  await next();
};
