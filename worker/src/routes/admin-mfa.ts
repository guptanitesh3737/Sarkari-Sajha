// Admin two-step verification (authenticator app, TOTP). Free and built in: no Identity Platform upgrade.
//
// Flow: an admin signs in normally, then enters a 6-digit code. On success the Worker adds custom claims
// { amfa: <auth_time of this sign-in>, amfaExp } to the account; the browser refreshes its ID token.
// requireAdmin (lib/auth.ts) and firestore.rules / storage.rules accept admin rights only when amfa equals
// the token's own auth_time, so the pass covers this one sign-in session and expires after SESSION_HOURS.
// Secrets live in admin_mfa/{uid} (no client access in rules), AES-GCM encrypted with ADMIN_MFA_KEY.
import type { App, AuthUser, Env } from '../env';
import { requireAdminRole, requireSuperAdmin, hasAdminAccess } from '../lib/auth';
import { deleteDoc, getDoc, setDoc } from '../lib/firestore';
import { getCustomClaims, getUserByEmail, setCustomClaims } from '../lib/admin-auth';
import { base32Encode, makeBackupCodes, otpauthUrl, seal, sha256Hex, unseal, verifyTotp } from '../lib/totp';

const SESSION_HOURS = 12;
const SETUP_MINUTES = 15;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

const docPath = (uid: string) => `admin_mfa/${uid}`;
const nowSec = () => Math.floor(Date.now() / 1000);
const backupHash = (uid: string, code: string) => sha256Hex(`${uid}:${code.trim().toLowerCase()}`);

/** Grant the 2-step pass to the caller's current sign-in session. Returns its expiry (unix seconds). */
async function grantSession(env: Env, user: AuthUser): Promise<number> {
  const until = nowSec() + SESSION_HOURS * 3600;
  const claims = await getCustomClaims(env, user.uid);
  await setCustomClaims(env, user.uid, { ...claims, amfa: user.authTime, amfaExp: until });
  return until;
}

/** Remove the 2-step pass claims from an account (keeps role and other claims). */
export async function clearMfaClaims(env: Env, uid: string): Promise<void> {
  const { amfa: _a, amfaExp: _e, ...rest } = await getCustomClaims(env, uid);
  await setCustomClaims(env, uid, rest);
}

async function audit(env: Env, user: AuthUser, details: string, severity = 'info') {
  await setDoc(env, `admin_activity/act_${crypto.randomUUID()}`, {
    adminUid: user.uid, adminName: user.email || 'Administrator', adminEmail: user.email,
    category: 'SECURITY', details, severity, timestamp: new Date().toISOString(),
  }).catch(() => {});
}

const codeFrom = async (c: any) => String(((await c.req.json().catch(() => ({}))) as any)?.code ?? '').trim();

export function registerAdminMfa(api: App, _root: App) {
  const notConfigured = (c: any) => c.json({ error: 'Two-step verification is not set up on the server.', code: 'mfa_not_configured' }, 503);

  api.get('/auth/admin-mfa/status', requireAdminRole, async (c) => {
    const user = c.var.user!;
    const d = await getDoc(c.env, docPath(user.uid));
    return c.json({
      configured: !!c.env.ADMIN_MFA_KEY,
      enrolled: !!d?.secret,
      verified: hasAdminAccess(user),
      until: user.adminMfaUntil || null,
      backupCodesLeft: Array.isArray(d?.backupHashes) ? d!.backupHashes.length : 0,
      lockedUntil: d?.lockedUntil && d.lockedUntil > nowSec() ? d.lockedUntil : null,
    });
  });

  /** Start enrolment: a new secret for the authenticator app (shown once as QR + text). */
  api.post('/auth/admin-mfa/setup', requireAdminRole, async (c) => {
    if (!c.env.ADMIN_MFA_KEY) return notConfigured(c);
    const user = c.var.user!;
    const d = await getDoc(c.env, docPath(user.uid));
    if (d?.secret) return c.json({ error: 'Two-step verification is already set up for this account.', code: 'already_enrolled' }, 409);
    const secret = crypto.getRandomValues(new Uint8Array(20));
    await setDoc(c.env, docPath(user.uid), { pendingSecret: await seal(c.env.ADMIN_MFA_KEY, secret, user.uid), pendingAt: nowSec(), email: user.email }, { merge: true });
    const b32 = base32Encode(secret);
    return c.json({ secret: b32, otpauthUrl: otpauthUrl(b32, user.email || user.uid) });
  });

  /** Finish enrolment with the first code from the app. Returns one-time backup codes (shown once). */
  api.post('/auth/admin-mfa/enable', requireAdminRole, async (c) => {
    if (!c.env.ADMIN_MFA_KEY) return notConfigured(c);
    const user = c.var.user!;
    const code = await codeFrom(c);
    const d = await getDoc(c.env, docPath(user.uid));
    if (d?.secret) return c.json({ error: 'Already set up.', code: 'already_enrolled' }, 409);
    if (!d?.pendingSecret || nowSec() - Number(d.pendingAt || 0) > SETUP_MINUTES * 60) {
      return c.json({ error: 'Setup expired. Please start again.', code: 'setup_expired' }, 400);
    }
    const secret = await unseal(c.env.ADMIN_MFA_KEY, d.pendingSecret, user.uid);
    const step = await verifyTotp(secret, code);
    if (step === null) return c.json({ error: 'That code is not right. Check the time on your phone and try the newest code.', code: 'bad_code' }, 400);
    const backupCodes = makeBackupCodes();
    await setDoc(c.env, docPath(user.uid), {
      secret: d.pendingSecret, lastStep: step, enabledAt: nowSec(), email: user.email,
      backupHashes: await Promise.all(backupCodes.map((b) => backupHash(user.uid, b))),
      failCount: 0, lockedUntil: 0,
    });
    const until = await grantSession(c.env, user);
    await audit(c.env, user, 'Turned on two-step verification');
    return c.json({ success: true, until, backupCodes });
  });

  /** Verify this session with a 6-digit code (or a backup code). */
  api.post('/auth/admin-mfa/verify', requireAdminRole, async (c) => {
    if (!c.env.ADMIN_MFA_KEY) return notConfigured(c);
    const user = c.var.user!;
    const code = (await codeFrom(c)).toLowerCase().replace(/\s/g, '');
    const d = await getDoc(c.env, docPath(user.uid));
    if (!d?.secret) return c.json({ error: 'Set up two-step verification first.', code: 'not_enrolled' }, 400);
    if (Number(d.lockedUntil || 0) > nowSec()) {
      return c.json({ error: 'Too many wrong codes. Try again in a few minutes.', code: 'locked', retryAfter: Number(d.lockedUntil) - nowSec() }, 429);
    }

    let ok = false;
    const patch: Record<string, any> = {};
    if (/^\d{6}$/.test(code)) {
      const step = await verifyTotp(await unseal(c.env.ADMIN_MFA_KEY, d.secret, user.uid), code, Number(d.lastStep ?? -1));
      if (step !== null) { ok = true; patch.lastStep = step; }
    } else if (/^[a-z0-9]{4}-?[a-z0-9]{4}$/.test(code)) {
      const norm = code.includes('-') ? code : `${code.slice(0, 4)}-${code.slice(4)}`;
      const h = await backupHash(user.uid, norm);
      const list: string[] = Array.isArray(d.backupHashes) ? d.backupHashes : [];
      if (list.includes(h)) { ok = true; patch.backupHashes = list.filter((x) => x !== h); }
    }

    if (!ok) {
      const fails = Number(d.failCount || 0) + 1;
      const locked = fails >= MAX_FAILS;
      await setDoc(c.env, docPath(user.uid), { failCount: locked ? 0 : fails, lockedUntil: locked ? nowSec() + LOCK_MINUTES * 60 : 0 }, { merge: true });
      if (locked) await audit(c.env, user, 'Two-step verification locked after repeated wrong codes', 'warning');
      return c.json({ error: 'That code is not right.', code: 'bad_code', attemptsLeft: locked ? 0 : MAX_FAILS - fails }, 400);
    }
    await setDoc(c.env, docPath(user.uid), { ...patch, failCount: 0, lockedUntil: 0, lastVerifiedAt: nowSec() }, { merge: true });
    const until = await grantSession(c.env, user);
    if (patch.backupHashes) await audit(c.env, user, `Signed in with a backup code (${patch.backupHashes.length} left)`, 'warning');
    return c.json({ success: true, until, backupCodesLeft: (patch.backupHashes ?? d.backupHashes ?? []).length });
  });

  /** The secret admin-panel path, for admins opening the panel from the menu (not shown to anyone else). */
  api.get('/auth/admin-path', requireAdminRole, (c) => {
    const p = (c.env.ADMIN_PATH || '').replace(/[^a-z0-9]/gi, '');
    return p ? c.json({ path: `/${p}` }) : c.json({ error: 'Admin path not configured.' }, 503);
  });

  /** Super admin: remove another admin's authenticator (lost phone). They set it up again on next visit. */
  api.post('/admin/mfa-reset', requireSuperAdmin, async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as any;
    const target = b.uid ? String(b.uid) : b.email ? (await getUserByEmail(c.env, String(b.email).trim().toLowerCase()))?.uid : undefined;
    if (!target) return c.json({ error: 'Admin not found.' }, 404);
    if (target === c.var.user!.uid) return c.json({ error: 'You cannot reset your own two-step verification here.' }, 400);
    await deleteDoc(c.env, docPath(target));
    await clearMfaClaims(c.env, target);
    await audit(c.env, c.var.user!, `Reset two-step verification for ${b.email || target}`, 'warning');
    return c.json({ success: true });
  });
}
