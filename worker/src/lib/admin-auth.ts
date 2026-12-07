// Identity Toolkit admin helpers (REST). Honours the Auth emulator.
import type { Env } from '../env';
import { getAccessToken } from './google-auth';

async function itk(env: Env, method: string, body: any): Promise<any> {
  const host = env.FIREBASE_AUTH_EMULATOR_HOST;
  const url = host
    ? `http://${host}/identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/${method}`
    : `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/${method}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: host ? 'Bearer owner' : `Bearer ${await getAccessToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Identity Toolkit ${method} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

/** Replace the user's custom claims (e.g. `{role:'admin'}`). User must re-fetch their ID token to see it. */
export async function setCustomClaims(env: Env, uid: string, claims: Record<string, unknown>): Promise<void> {
  await itk(env, 'accounts:update', { localId: uid, customAttributes: JSON.stringify(claims) });
}

export interface AuthAccount { uid: string; email?: string; emailVerified?: boolean; displayName?: string; disabled?: boolean; customAttributes?: string }

export async function getUserByEmail(env: Env, email: string): Promise<AuthAccount | null> {
  const r = await itk(env, 'accounts:lookup', { email: [email] });
  const u = r.users?.[0];
  return u ? { uid: u.localId, email: u.email, emailVerified: u.emailVerified, displayName: u.displayName, disabled: u.disabled, customAttributes: u.customAttributes } : null;
}

/** Invalidate all refresh tokens issued before now. */
export async function revokeRefreshTokens(env: Env, uid: string): Promise<void> {
  await itk(env, 'accounts:update', { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) });
}

/** Enable/disable the Auth account. */
export async function setDisabled(env: Env, uid: string, disabled: boolean): Promise<void> {
  await itk(env, 'accounts:update', { localId: uid, disableUser: disabled });
}
