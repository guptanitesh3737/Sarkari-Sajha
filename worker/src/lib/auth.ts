// Firebase ID-token verification + Hono auth middlewares.
import { createRemoteJWKSet, jwtVerify, decodeJwt } from 'jose';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv, AuthUser, Env } from '../env';
import { getDoc } from './firestore';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const ADMIN_ROLES = new Set(['super_admin', 'admin', 'editor']);
const BOOTSTRAP_ADMIN_EMAILS = new Set(['vlamdirp97@gmail.com']);

export const isAdminRole = (role: string) => ADMIN_ROLES.has(role);

const jwks = createRemoteJWKSet(new URL(JWKS_URL)); // keys cached in isolate by jose
const cache = new Map<string, { user: AuthUser | null; exp: number }>();
const TTL_MS = 60_000;

async function verifyToken(env: Env, token: string): Promise<Record<string, any>> {
  const issuer = `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`;
  if (env.FIREBASE_AUTH_EMULATOR_HOST) {
    // Emulator tokens are unsigned (alg none): decode and check claims only.
    const p = decodeJwt(token);
    if (p.aud !== env.FIREBASE_PROJECT_ID || p.iss !== issuer) throw new Error('bad emulator token');
    return p;
  }
  const { payload } = await jwtVerify(token, jwks, { issuer, audience: env.FIREBASE_PROJECT_ID, algorithms: ['RS256'] });
  if (!payload.sub) throw new Error('no sub');
  return payload;
}

/** Verify a bearer token and build the user context; null when invalid. Suspension is NOT checked here. */
export async function authenticate(env: Env, authorization: string | undefined): Promise<AuthUser | null> {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token || token.length > 4096) return null;

  const hit = cache.get(token);
  if (hit && hit.exp > Date.now()) return hit.user;

  let user: AuthUser | null = null;
  try {
    const p = await verifyToken(env, token);
    const uid = String(p.user_id || p.sub);
    const email = String(p.email || '').toLowerCase().trim();
    const emailVerified = p.email_verified === true;
    const profile = await getDoc(env, `users/${uid}`).catch(() => null);
    const claimRole = typeof p.role === 'string' ? p.role : '';
    let role = claimRole || (profile?.role as string) || 'candidate';
    if (emailVerified && BOOTSTRAP_ADMIN_EMAILS.has(email)) role = 'super_admin';
    user = { uid, email, emailVerified, name: String(profile?.name || p.name || email.split('@')[0] || ''), role, profile };
  } catch {
    user = null;
  }
  cache.set(token, { user, exp: Date.now() + (user ? TTL_MS : 15_000) });
  if (cache.size > 500) for (const [k, v] of cache) if (v.exp < Date.now()) cache.delete(k);
  return user;
}

const bearer = (c: { req: { header: (n: string) => string | undefined } }) => c.req.header('Authorization');

/** Sets c.var.user (or null) and never rejects. */
export const optionalAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const u = await authenticate(c.env, bearer(c));
  c.set('user', u && u.profile?.status !== 'suspended' ? u : null);
  await next();
};

/** 401 if not signed in, 403 if the account is suspended. */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const u = await authenticate(c.env, bearer(c));
  if (!u) return c.json({ error: 'Authentication required.' }, 401);
  if (u.profile?.status === 'suspended') return c.json({ error: 'Account suspended.' }, 403);
  c.set('user', u);
  await next();
};

/** admin / editor / super_admin only. */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const res = await requireUser(c, async () => {});
  if (res) return res;
  if (!isAdminRole(c.var.user!.role)) return c.json({ error: 'Admin access required.' }, 403);
  await next();
};

export const requireSuperAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const res = await requireUser(c, async () => {});
  if (res) return res;
  if (c.var.user!.role !== 'super_admin') return c.json({ error: 'Super admin access required.' }, 403);
  await next();
};
