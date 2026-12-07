// Look up a Firebase Auth account by uid (Identity Toolkit REST; honours the Auth emulator).
import type { Env } from '../env';
import { getAccessToken } from './google-auth';

export interface AuthLookup { uid: string; email?: string; role?: string }

export async function lookupAuthUser(env: Env, uid: string): Promise<AuthLookup | null> {
  const host = env.FIREBASE_AUTH_EMULATOR_HOST;
  const url = host
    ? `http://${host}/identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:lookup`
    : `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:lookup`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: host ? 'Bearer owner' : `Bearer ${await getAccessToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ localId: [uid] }),
  });
  if (!res.ok) throw new Error(`Identity Toolkit lookup ${res.status}`);
  const u = ((await res.json()) as any).users?.[0];
  if (!u) return null;
  let role: string | undefined;
  try { role = u.customAttributes ? JSON.parse(u.customAttributes).role : undefined; } catch { /* ignore */ }
  return { uid: u.localId, email: u.email, role };
}
