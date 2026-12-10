/**
 * E2E tests for the email one-time-code routes (/api/auth/email-otp/send + /verify).
 * Needs the Worker started with OTP_DEV_ECHO=true (and no ZEPTOMAIL_TOKEN) so `send` returns `devCode`,
 * plus the Auth + Firestore emulators. See README.md.
 */
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { api, cleanupAll, createUser, PROJECT_ID, EMULATOR_HOST } from './helpers.ts';

const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!EMULATOR_HOST || !FS_HOST) throw new Error('OTP tests need FIREBASE_AUTH_EMULATOR_HOST and FIRESTORE_EMULATOR_HOST.');

const ITK = `http://${EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;
const FS = `http://${FS_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const rand = () => randomBytes(5).toString('hex');
const newEmail = () => `otp-${rand()}@example.com`;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const otpDocId = (purpose: string, email: string) => sha(`${purpose}:${email}`);

// Each test uses its own fake client IP so the per-IP send/verify limits (10 / 600s) never couple tests.
let ipN = 0;
const ipHeaders = () => ({ 'CF-Connecting-IP': `10.77.${Math.floor(++ipN / 250)}.${(ipN % 250) + 1}` });

const trackedUids = new Set<string>();
const trackedOtpDocs = new Set<string>();

async function itk(p: string, body: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(`${ITK}/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { status: r.status, ok: r.ok, json: (await r.json()) as any };
}
const ownerHdr = { Authorization: 'Bearer owner' };
const lookup = async (idToken: string) => (await itk('accounts:lookup?key=fake', { idToken })).json.users?.[0];
const lookupEmail = async (email: string) => (await itk(`projects/${PROJECT_ID}/accounts:lookup`, { email: [email] }, ownerHdr)).json.users?.[0];

async function signUpUnverified(email: string, password: string) {
  const r = await itk('accounts:signUp?key=fake', { email, password, returnSecureToken: true });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  trackedUids.add(r.json.localId);
  return { uid: r.json.localId as string, idToken: r.json.idToken as string };
}

async function exchange(customToken: string) {
  const r = await itk('accounts:signInWithCustomToken?key=fake', { token: customToken, returnSecureToken: true });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const idToken = r.json.idToken as string;
  const uid = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString()).user_id as string;
  return { idToken, uid };
}

function sendLogin(email: string, ip = ipHeaders()) {
  trackedOtpDocs.add(otpDocId('login', email));
  return api('POST', '/api/auth/email-otp/send', { body: { purpose: 'login', email }, headers: ip });
}
function verifyLogin(email: string, code: string, ip = ipHeaders()) {
  return api('POST', '/api/auth/email-otp/verify', { body: { purpose: 'login', email, code }, headers: ip });
}
const wrongCode = (real: string) => (real === '000000' ? '111111' : '000000');

async function loginOk(email: string) {
  const ip = ipHeaders();
  const s = await sendLogin(email, ip);
  assert.equal(s.status, 200, s.text);
  const v = await verifyLogin(email, s.json.devCode, ip);
  assert.equal(v.status, 200, v.text);
  const { uid } = await exchange(v.json.customToken);
  trackedUids.add(uid);
  return { v, uid };
}

after(async () => {
  for (const uid of trackedUids) {
    await itk(`projects/${PROJECT_ID}/accounts:delete`, { localId: uid }, ownerHdr).catch(() => {});
    await fetch(`${FS}/users/${uid}`, { method: 'DELETE', headers: ownerHdr }).catch(() => {});
  }
  for (const id of trackedOtpDocs) await fetch(`${FS}/email_otps/${id}`, { method: 'DELETE', headers: ownerHdr }).catch(() => {});
  await cleanupAll();
});

describe('login: send', () => {
  it('rejects an invalid email with 400', async () => {
    for (const email of ['', 'nope', 'a@b', 'a b@c.com']) {
      const r = await api('POST', '/api/auth/email-otp/send', { body: { purpose: 'login', email }, headers: ipHeaders() });
      assert.equal(r.status, 400, `${email}: ${r.text}`);
    }
  });

  it('sends a code (devCode, expiresIn, resendIn) and rate-limits an immediate resend', async () => {
    const email = newEmail();
    const ip = ipHeaders();
    const r = await sendLogin(email, ip);
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.success, true);
    assert.match(r.json.devCode, /^\d{6}$/);
    assert.equal(r.json.expiresIn, 600);
    assert.equal(r.json.resendIn, 60);
    const again = await sendLogin(email, ip);
    assert.equal(again.status, 429, again.text);
    assert.ok(again.json.retryAfter > 0 && again.json.retryAfter <= 60);
  });

  it('treats the email case-insensitively', async () => {
    const email = newEmail();
    const r = await sendLogin(email.toUpperCase());
    assert.equal(r.status, 200, r.text);
    trackedOtpDocs.add(otpDocId('login', email));
    const v = await verifyLogin(email, r.json.devCode);
    assert.equal(v.status, 200, v.text);
    trackedUids.add((await exchange(v.json.customToken)).uid);
  });
});

describe('login: verify', () => {
  it('rejects malformed codes with 400', async () => {
    const r = await verifyLogin(newEmail(), '12345');
    assert.equal(r.status, 400);
  });

  it('rejects a code when none was requested with 400', async () => {
    const r = await verifyLogin(newEmail(), '123456');
    assert.equal(r.status, 400);
  });

  it('wrong code -> 400 with attemptsLeft; right code -> customToken, new user, verified, works on /api/profile; single use', async () => {
    const email = newEmail();
    const ip = ipHeaders();
    const s = await sendLogin(email, ip);
    const code = s.json.devCode as string;

    const bad = await verifyLogin(email, wrongCode(code), ip);
    assert.equal(bad.status, 400, bad.text);
    assert.equal(bad.json.attemptsLeft, 4);

    const ok = await verifyLogin(email, code, ip);
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.success, true);
    assert.equal(ok.json.isNewUser, true);
    assert.ok(typeof ok.json.customToken === 'string' && ok.json.customToken.length > 50);

    const { idToken, uid } = await exchange(ok.json.customToken);
    trackedUids.add(uid);
    const acct = await lookup(idToken);
    assert.equal(acct.localId, uid);
    assert.equal(acct.email, email);
    assert.equal(acct.emailVerified, true);

    const profile = await api('GET', '/api/profile', { token: idToken, headers: ip });
    assert.equal(profile.status, 200, profile.text);

    // single use
    const reuse = await verifyLogin(email, code, ip);
    assert.equal(reuse.status, 400, reuse.text);
  });

  it('second login for the same email -> isNewUser:false and the same uid', async () => {
    const email = newEmail();
    const first = await loginOk(email);
    assert.equal(first.v.json.isNewUser, true);
    const second = await loginOk(email);
    assert.equal(second.v.json.isNewUser, false);
    assert.equal(second.uid, first.uid);
  });

  it('locks after too many wrong attempts (6th -> 429) and the right code no longer works', async () => {
    const email = newEmail();
    const ip = ipHeaders();
    const s = await sendLogin(email, ip);
    const code = s.json.devCode as string;
    const w = wrongCode(code);
    for (let i = 1; i <= 5; i++) {
      const r = await verifyLogin(email, w, ip);
      assert.equal(r.status, 400, `attempt ${i}: ${r.text}`);
      assert.equal(r.json.attemptsLeft, 5 - i);
    }
    const locked = await verifyLogin(email, w, ip);
    assert.equal(locked.status, 429, locked.text);
    const right = await verifyLogin(email, code, ip);
    assert.equal(right.status, 400, right.text);
    assert.equal(right.json.customToken, undefined);
  });

  it('pre-hijack protection: unverified password account is adopted, verified, and its password dropped', async () => {
    const email = newEmail();
    const password = `Pw-${rand()}-${rand()}`;
    const pre = await signUpUnverified(email, password);
    assert.notEqual((await lookupEmail(email)).emailVerified, true);

    const { v, uid } = await loginOk(email);
    assert.equal(uid, pre.uid);
    assert.equal(v.json.isNewUser, false);
    const after = await lookupEmail(email);
    assert.equal(after.emailVerified, true);

    const pw = await itk('accounts:signInWithPassword?key=fake', { email, password, returnSecureToken: true });
    assert.notEqual(pw.status, 200, 'old password must no longer sign in');

    // the account must stay reachable by email (not orphaned): a later OTP login maps to the same uid
    const again = await loginOk(email);
    assert.equal(again.uid, pre.uid);
    assert.equal(again.v.json.isNewUser, false);
  });
});

describe('verify purpose', () => {
  it('signed-out -> 401 on send and verify', async () => {
    const s = await api('POST', '/api/auth/email-otp/send', { body: { purpose: 'verify' }, headers: ipHeaders() });
    assert.equal(s.status, 401);
    const v = await api('POST', '/api/auth/email-otp/verify', { body: { purpose: 'verify', code: '123456' }, headers: ipHeaders() });
    assert.equal(v.status, 401);
  });

  it('unverified user: send, wrong code 400, right code 200 -> emailVerified true', async () => {
    const email = newEmail();
    const u = await signUpUnverified(email, `Pw-${rand()}-${rand()}`);
    const ip = ipHeaders();
    trackedOtpDocs.add(otpDocId('verify', email));

    const s = await api('POST', '/api/auth/email-otp/send', { token: u.idToken, body: { purpose: 'verify' }, headers: ip });
    assert.equal(s.status, 200, s.text);
    assert.match(s.json.devCode, /^\d{6}$/);

    const bad = await api('POST', '/api/auth/email-otp/verify', { token: u.idToken, body: { purpose: 'verify', code: wrongCode(s.json.devCode) }, headers: ip });
    assert.equal(bad.status, 400, bad.text);
    assert.equal(bad.json.attemptsLeft, 4);

    const ok = await api('POST', '/api/auth/email-otp/verify', { token: u.idToken, body: { purpose: 'verify', code: s.json.devCode }, headers: ip });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.emailVerified, true);
    assert.equal((await lookup(u.idToken)).emailVerified, true);
  });

  it('already-verified user -> alreadyVerified:true', async () => {
    const u = await createUser(null); // verified; cleaned up by cleanupAll()
    const r = await api('POST', '/api/auth/email-otp/send', { token: u.token, body: { purpose: 'verify' }, headers: ipHeaders() });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.alreadyVerified, true);
    assert.equal(r.json.devCode, undefined);
  });

  it('ignores a body email: the code belongs to the token email', async () => {
    const email = newEmail();
    const other = `someoneelse-${rand()}@example.com`;
    const u = await signUpUnverified(email, `Pw-${rand()}-${rand()}`);
    const ip = ipHeaders();
    trackedOtpDocs.add(otpDocId('verify', email));
    trackedOtpDocs.add(otpDocId('verify', other));

    const s = await api('POST', '/api/auth/email-otp/send', { token: u.idToken, body: { purpose: 'verify', email: other }, headers: ip });
    assert.equal(s.status, 200, s.text);
    const own = await fetch(`${FS}/email_otps/${otpDocId('verify', email)}`, { headers: ownerHdr });
    const foreign = await fetch(`${FS}/email_otps/${otpDocId('verify', other)}`, { headers: ownerHdr });
    assert.equal(own.status, 200, 'code doc must exist for the token email');
    assert.equal(foreign.status, 404, 'no code doc for the body email');

    const ok = await api('POST', '/api/auth/email-otp/verify', { token: u.idToken, body: { purpose: 'verify', email: other, code: s.json.devCode }, headers: ip });
    assert.equal(ok.status, 200, ok.text);
    assert.equal((await lookupEmail(email)).emailVerified, true);
    assert.equal(await lookupEmail(other), undefined);
  });

  it('a verify code cannot be used by a different signed-in user', async () => {
    const a = await signUpUnverified(newEmail(), `Pw-${rand()}-${rand()}`);
    const b = await createUser(null);
    const ip = ipHeaders();
    const s = await api('POST', '/api/auth/email-otp/send', { token: a.idToken, body: { purpose: 'verify' }, headers: ip });
    assert.equal(s.status, 200, s.text);
    const r = await api('POST', '/api/auth/email-otp/verify', { token: b.token, body: { purpose: 'verify', code: s.json.devCode }, headers: ip });
    assert.equal(r.status, 400, r.text);
  });
});

describe('Firestore rules', () => {
  it('email_otps docs are not readable or writable by clients', async () => {
    const u = await createUser(null);
    const email = newEmail();
    const s = await sendLogin(email);
    assert.equal(s.status, 200, s.text);
    const url = `${FS}/email_otps/${otpDocId('login', email)}`;
    const asOwner = await fetch(url, { headers: ownerHdr });
    assert.equal(asOwner.status, 200, 'doc should exist for admin');
    const asUser = await fetch(url, { headers: { Authorization: `Bearer ${u.token}` } });
    assert.equal(asUser.status, 403, await asUser.text());
    const anon = await fetch(url);
    assert.ok([401, 403].includes(anon.status), `anon status ${anon.status}`);
    const write = await fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { attempts: { integerValue: '0' } } }) });
    assert.equal(write.status, 403);
  });
});
