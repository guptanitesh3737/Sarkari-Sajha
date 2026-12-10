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

/** The user's current custom claims ({} when none). */
export async function getCustomClaims(env: Env, uid: string): Promise<Record<string, unknown>> {
  const r = await itk(env, 'accounts:lookup', { localId: [uid] });
  const raw = r.users?.[0]?.customAttributes;
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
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

/**
 * Mark the email as verified (and optionally invalidate an unproven password).
 * The password is replaced with a random one rather than unlinking the provider: unlinking the
 * only provider also clears the account's email and emailVerified (seen on the Auth emulator),
 * which would orphan the account.
 */
export async function markEmailVerified(env: Env, uid: string, dropPassword = false): Promise<void> {
  const randomPassword = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await itk(env, 'accounts:update', { localId: uid, emailVerified: true, ...(dropPassword ? { password: randomPassword } : {}) });
}

/** Create a passwordless account with a verified email. */
export async function createVerifiedUser(env: Env, email: string): Promise<string> {
  const r = await itk(env, 'accounts', { email, emailVerified: true });
  return String(r.localId);
}

export type OobRequest = 'PASSWORD_RESET' | 'VERIFY_EMAIL' | 'EMAIL_SIGNIN';

/**
 * Create a Firebase email action link without Firebase sending an email (Admin `returnOobLink`),
 * so we can send it in our own template. Returns null when there is no account for the email
 * (reset / verify), which callers must not reveal.
 */
export async function generateOobLink(env: Env, requestType: OobRequest, email: string, continueUrl?: string): Promise<string | null> {
  try {
    const r = await itk(env, 'accounts:sendOobCode', {
      requestType,
      email,
      returnOobLink: true,
      ...(continueUrl ? { continueUrl, canHandleCodeInApp: requestType === 'EMAIL_SIGNIN' } : {}),
    });
    return r.oobLink ? String(r.oobLink) : null;
  } catch (err) {
    if (/EMAIL_NOT_FOUND|USER_NOT_FOUND/.test((err as Error).message)) return null;
    throw err;
  }
}
