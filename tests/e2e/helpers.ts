/**
 * Shared helpers for the end-to-end API suite.
 *
 * Modes
 *  - Emulator: FIREBASE_AUTH_EMULATOR_HOST is set. Users are created through the Auth emulator REST API.
 *  - Live:     E2E_LIVE=1. Users are created with firebase-admin (GOOGLE_APPLICATION_CREDENTIALS) and
 *              exchanged for ID tokens through the real Identity Toolkit.
 *
 * Every created user is tracked and removed by `cleanupAll()` (call it from an `after` hook).
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const appletConfig = JSON.parse(readFileSync(path.join(here, '../../firebase-applet-config.json'), 'utf8')) as {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
};

export const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
export const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || appletConfig.projectId;
export const EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '';
export const IS_LIVE = process.env.E2E_LIVE === '1';
export const MODE: 'emulator' | 'live' = EMULATOR_HOST ? 'emulator' : 'live';

if (!EMULATOR_HOST && !IS_LIVE) {
  throw new Error('Set FIREBASE_AUTH_EMULATOR_HOST (emulator mode) or E2E_LIVE=1 (live mode, needs GOOGLE_APPLICATION_CREDENTIALS).');
}

// ---------------------------------------------------------------- HTTP

export interface ApiResult<T = any> { status: number; json: T; text: string; headers: Headers }

export async function api<T = any>(
  method: string,
  p: string,
  opts: { token?: string | null; body?: unknown; headers?: Record<string, string> } = {}
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: string | undefined;
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${BASE_URL}${p}`, { method, headers, body });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON (sitemap, robots) */ }
  return { status: res.status, json, text, headers: res.headers };
}

// ---------------------------------------------------------------- users

export interface TestUser { uid: string; email: string; password: string; token: string; role: string; refreshToken?: string }

const created: { uid: string; email: string }[] = [];
const extraDocs: { collection: string; id: string }[] = [];
const rand = () => randomBytes(5).toString('hex');

async function emulatorUser(role: string | null): Promise<TestUser> {
  const email = `e2e-${rand()}@example.com`;
  const password = `Pw-${rand()}-${rand()}`;
  const base = `http://${EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;
  const post = async (url: string, body: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`Auth emulator ${url} -> ${r.status} ${JSON.stringify(j)}`);
    return j;
  };
  const signUp = await post(`${base}/accounts:signUp?key=fake`, { email, password, returnSecureToken: true });
  const uid: string = signUp.localId;
  created.push({ uid, email });
  const update: Record<string, unknown> = { localId: uid, emailVerified: true };
  if (role) update.customAttributes = JSON.stringify({ role });
  await post(`${base}/projects/${PROJECT_ID}/accounts:update`, update, { Authorization: 'Bearer owner' });
  const signIn = await post(`${base}/accounts:signInWithPassword?key=fake`, { email, password, returnSecureToken: true });
  return { uid, email, password, token: signIn.idToken, role: role || 'candidate', refreshToken: signIn.refreshToken };
}

let adminSdk: Promise<{ auth: import('firebase-admin/auth').Auth; db: import('firebase-admin/firestore').Firestore } | null> | null = null;
/** firebase-admin handle used for live user management and for Firestore cleanup (emulator or live). */
function getAdminSdk() {
  adminSdk ??= (async () => {
    if (MODE === 'emulator' && !process.env.FIRESTORE_EMULATOR_HOST) return null; // no way to reach Firestore
    const { initializeApp, getApps, applicationDefault, cert } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');
    const { getFirestore } = await import('firebase-admin/firestore');
    const app = getApps().find(a => a.name === 'e2e') ||
      initializeApp(MODE === 'live' ? {
        // A key file signs custom tokens locally (applicationDefault() would need the IAM Credentials API).
        credential: process.env.GOOGLE_APPLICATION_CREDENTIALS ? cert(process.env.GOOGLE_APPLICATION_CREDENTIALS) : applicationDefault(),
        projectId: PROJECT_ID
      } : { projectId: PROJECT_ID }, 'e2e');
    const dbId = process.env.FIRESTORE_DATABASE_ID ?? appletConfig.firestoreDatabaseId;
    const db = dbId && dbId !== '(default)' ? getFirestore(app, dbId) : getFirestore(app);
    return { auth: getAuth(app), db };
  })();
  return adminSdk;
}

async function liveUser(role: string | null): Promise<TestUser> {
  const sdk = (await getAdminSdk())!;
  const email = `e2e-${rand()}@example.com`;
  const password = `Pw-${rand()}-${rand()}`;
  const rec = await sdk.auth.createUser({ email, password, emailVerified: true });
  created.push({ uid: rec.uid, email });
  if (role) await sdk.auth.setCustomUserClaims(rec.uid, { role });
  const custom = await sdk.auth.createCustomToken(rec.uid);
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${appletConfig.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: custom, returnSecureToken: true })
  });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`signInWithCustomToken failed: ${JSON.stringify(j)}`);
  return { uid: rec.uid, email, password, token: j.idToken, role: role || 'candidate', refreshToken: j.refreshToken };
}

/** Create a verified user. role=null gives a normal candidate; 'admin' (etc.) sets the custom claim. */
export const createUser = (role: string | null = null) => (MODE === 'emulator' ? emulatorUser(role) : liveUser(role));

/** A brand-new sign-in (new auth_time) for an existing test user: a second device/session. */
export async function createUserSession(u: TestUser): Promise<TestUser> {
  const url = MODE === 'emulator'
    ? `http://${EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`
    : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${appletConfig.apiKey}`;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: u.email, password: u.password, returnSecureToken: true }) });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`sign-in failed: ${JSON.stringify(j)}`);
  return { ...u, token: j.idToken, refreshToken: j.refreshToken };
}

/** Fresh ID token for the SAME sign-in session (keeps auth_time), so new custom claims show up. */
export async function refreshToken(u: TestUser): Promise<void> {
  const url = MODE === 'emulator'
    ? `http://${EMULATOR_HOST}/securetoken.googleapis.com/v1/token?key=fake`
    : `https://securetoken.googleapis.com/v1/token?key=${appletConfig.apiKey}`;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: u.refreshToken || '' }) });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`token refresh failed: ${JSON.stringify(j)}`);
  u.token = j.id_token;
  u.refreshToken = j.refresh_token;
}

/** Register a Firestore doc to delete at cleanup (e.g. a broadcast notification). */
export const trackDoc = (collection: string, id: string) => { extraDocs.push({ collection, id }); };

// ---------------------------------------------------------------- cleanup

const USER_OWNED = ['applications', 'quiz_attempts', 'in_app_notifications', 'ai_usage', 'notification_reads'];

export async function cleanupAll(): Promise<void> {
  const errors: string[] = [];
  const sdk = await getAdminSdk().catch((e) => { errors.push(`admin sdk: ${e.message}`); return null; });
  if (sdk) {
    for (const d of extraDocs) {
      await sdk.db.collection(d.collection).doc(d.id).delete().catch(e => errors.push(`${d.collection}/${d.id}: ${e.message}`));
    }
    for (const u of created) {
      try {
        await sdk.db.collection('users').doc(u.uid).delete();
        for (const col of USER_OWNED) {
          const snap = await sdk.db.collection(col).where('userId', '==', u.uid).get();
          await Promise.all(snap.docs.map(d => d.ref.delete()));
        }
        // notification_reads / ai_usage may be keyed by uid rather than carrying userId
        await sdk.db.collection('notification_reads').doc(u.uid).delete();
        const usage = await sdk.db.collection('ai_usage').where('userId', '==', u.uid).get();
        await Promise.all(usage.docs.map(d => d.ref.delete()));
      } catch (e: any) { errors.push(`firestore ${u.uid}: ${e.message}`); }
    }
  }
  for (const u of created) {
    try {
      if (MODE === 'live' && sdk) await sdk.auth.deleteUser(u.uid);
      else if (MODE === 'emulator') {
        await fetch(`http://${EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:delete`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify({ localId: u.uid })
        });
      }
    } catch (e: any) { errors.push(`auth ${u.uid}: ${e.message}`); }
  }
  created.length = 0;
  extraDocs.length = 0;
  if (errors.length) console.warn('[e2e cleanup] issues:\n  ' + errors.join('\n  '));
}
