// Best-effort rate limiting (KV is eventually consistent; memory fallback is per-isolate).
import type { MiddlewareHandler } from 'hono';
import type { AppEnv, Env } from '../env';
import { incrementDoc } from './firestore';

const mem = new Map<string, { n: number; reset: number }>();

/** Fixed-window counter. Returns true if the request is allowed. */
export async function checkRate(env: Env, key: string, limit: number, windowSec: number): Promise<boolean> {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const k = `rl:${key}:${win}`;
  if (env.CACHE) {
    try {
      const n = Number((await env.CACHE.get(k)) || 0) + 1;
      if (n > limit) return false;
      await env.CACHE.put(k, String(n), { expirationTtl: Math.max(60, windowSec) });
      return true;
    } catch { /* fall through to memory */ }
  }
  const now = Date.now();
  const e = mem.get(k);
  if (!e || e.reset < now) {
    if (mem.size > 2000) for (const [kk, v] of mem) if (v.reset < now) mem.delete(kk);
    mem.set(k, { n: 1, reset: now + windowSec * 1000 });
    return true;
  }
  e.n++;
  return e.n <= limit;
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

/** Increment today's AI usage for uid and report whether it is within the cap. */
export async function checkAiDailyCap(env: Env, uid: string): Promise<{ ok: boolean; count: number; limit: number }> {
  const limit = Number(env.AI_DAILY_LIMIT || 50);
  const day = todayIso();
  const r = await incrementDoc(env, `ai_usage/${uid}_${day}`, { count: 1 }, { userId: uid, date: day, updatedAt: new Date().toISOString() });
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
