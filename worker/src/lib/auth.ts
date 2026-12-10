// Firebase ID-token verification + Hono auth middlewares.
import { createRemoteJWKSet, jwtVerify, decodeJwt } from 'jose';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv, AuthUser, Env } from '../env';
import { getDoc } from './firestore';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const ADMIN_ROLES = new Set(['super_admin', 'admin', 'editor']);

export const isAdminRole = (role: string) => ADMIN_ROLES.has(role);

/** Admin role AND this sign-in session passed the authenticator-app check (routes/admin-mfa.ts). */
export const hasAdminAccess = (u: AuthUser | null | undefined): boolean =>
  !!u && isAdminRole(u.role) && u.adminMfaUntil > Date.now() / 1000;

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
    const role = claimRole || (profile?.role as string) || 'candidate';
    const authTime = Number(p.auth_time) || 0;
    // The 2-step claim is bound to one sign-in session: a fresh sign-in elsewhere has another auth_time.
    const adminMfaUntil = authTime > 0 && p.amfa === authTime ? Number(p.amfaExp) || 0 : 0;
    user = { uid, email, emailVerified, name: String(profile?.name || p.name || email.split('@')[0] || ''), role, profile, authTime, adminMfaUntil };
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

/** admin / editor / super_admin role, WITHOUT the 2-step check. Only for the 2-step routes themselves. */
export const requireAdminRole: MiddlewareHandler<AppEnv> = async (c, next) => {
  const res = await requireUser(c, async () => {});
  if (res) return res;
  if (!isAdminRole(c.var.user!.role)) return c.json({ error: 'Admin access required.' }, 403);
  await next();
};

const mfaRequired = (c: any) =>
  c.json({ error: 'Two-step verification required. Enter the code from your authenticator app.', code: 'admin_mfa_required' }, 403);

/** admin / editor / super_admin who passed 2-step verification in this session. */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const res = await requireAdminRole(c, async () => {});
  if (res) return res;
  if (!hasAdminAccess(c.var.user)) return mfaRequired(c);
  await next();
};

export const requireSuperAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const res = await requireUser(c, async () => {});
  if (res) return res;
  if (c.var.user!.role !== 'super_admin') return c.json({ error: 'Super admin access required.' }, 403);
  if (!hasAdminAccess(c.var.user)) return mfaRequired(c);
  await next();
};
