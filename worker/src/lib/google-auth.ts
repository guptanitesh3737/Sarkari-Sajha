// Service-account OAuth2 access token (RS256 JWT -> token endpoint). Signing is CPU-heavy,
// so the token is cached in isolate memory and in KV until 5 min before expiry.
import { SignJWT, importPKCS8 } from 'jose';
import type { Env } from '../env';

const SCOPE = [
  'https://www.googleapis.com/auth/datastore',
  'https://www.googleapis.com/auth/identitytoolkit',
  'https://www.googleapis.com/auth/cloud-platform',
].join(' ');
const KV_KEY = 'google-access-token';

let mem: { token: string; exp: number } | null = null; // exp in ms
let pending: Promise<string> | null = null;

export async function getAccessToken(env: Env): Promise<string> {
  const now = Date.now();
  if (mem && mem.exp - 5 * 60_000 > now) return mem.token;

  if (env.CACHE) {
    const kv = await env.CACHE.get<{ token: string; exp: number }>(KV_KEY, 'json').catch(() => null);
    if (kv && kv.exp - 5 * 60_000 > now) { mem = kv; return kv.token; }
  }
  // De-dupe concurrent refreshes within an isolate.
  pending ??= mint(env).finally(() => { pending = null; });
  return pending;
}

async function mint(env: Env): Promise<string> {
  if (!env.FIREBASE_SERVICE_ACCOUNT) throw new Error('FIREBASE_SERVICE_ACCOUNT secret is not configured');
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as { client_email: string; private_key: string; token_uri?: string };
  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const key = await importPKCS8(sa.private_key, 'RS256');
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience(tokenUri)
    .setIssuedAt()
    .setExpirationTime('55m')
    .sign(key);

  const res = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  mem = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  if (env.CACHE) {
    // KV minimum TTL is 60s; entry is ignored by readers 5 min before exp anyway.
    await env.CACHE.put(KV_KEY, JSON.stringify(mem), { expirationTtl: Math.max(60, j.expires_in - 60) }).catch(() => {});
  }
  return j.access_token;
}
