// Email one-time codes (6 digits), built on Firebase Auth:
//  - purpose 'verify': a signed-in user proves their email -> Firebase emailVerified=true.
//  - purpose 'login' : passwordless sign-in -> Firebase custom token (account created if new).
// Codes are stored only as salted SHA-256 hashes in `email_otps` (no client access by rules).
import type { App, Env } from '../env';
import { optionalAuth } from '../lib/auth';
import { checkRate } from '../lib/ratelimit';
import { verifyTurnstile } from '../lib/turnstile';
import { deleteDoc, getDoc, incrementDoc, setDoc } from '../lib/firestore';
import { createVerifiedUser, getUserByEmail, markEmailVerified } from '../lib/admin-auth';
import { createCustomToken } from '../lib/custom-token';
import { emailConfigured, otpEmail, sendEmail } from '../lib/email';

const CODE_TTL_MIN = 10;
const RESEND_AFTER_SEC = 60;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Purpose = 'login' | 'verify';

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sixDigits(): string {
  // Rejection sampling: uniform over 000000-999999.
  const buf = new Uint32Array(1);
  let n: number;
  do { crypto.getRandomValues(buf); n = buf[0]; } while (n >= 4_294_000_000);
  return String(n % 1_000_000).padStart(6, '0');
}

const devEcho = (env: Env) => env.OTP_DEV_ECHO === 'true' && !!env.FIREBASE_AUTH_EMULATOR_HOST;
const pepper = (env: Env) => env.OTP_PEPPER || env.FIREBASE_PROJECT_ID;
const docPath = async (purpose: Purpose, email: string) => `email_otps/${await sha256(`${purpose}:${email}`)}`;
const codeHash = async (env: Env, path: string, code: string) => sha256(`${code}:${path}:${pepper(env)}`);
const normEmail = (e: unknown) => String(e ?? '').trim().toLowerCase().slice(0, 254);

async function readBody(c: any): Promise<Record<string, any>> {
  try { const b = await c.req.json(); return b && typeof b === 'object' ? b : {}; } catch { return {}; }
}

export function registerAuthOtp(api: App, _root: App) {
  /** Send a code. Body: { purpose: 'login'|'verify', email? (login only), turnstileToken? } */
  api.post('/auth/email-otp/send', optionalAuth, async (c) => {
    const b = await readBody(c);
    const purpose: Purpose = b.purpose === 'verify' ? 'verify' : 'login';
    const ip = c.req.header('CF-Connecting-IP') || 'local';
    const user = c.var.user;

    let email: string;
    if (purpose === 'verify') {
      if (!user) return c.json({ error: 'Please sign in first.' }, 401);
      if (!user.email) return c.json({ error: 'This account has no email address.' }, 400);
      if (user.emailVerified) return c.json({ success: true, alreadyVerified: true });
      email = user.email; // never trust a body email for verification
    } else {
      email = normEmail(b.email);
      if (!EMAIL_RE.test(email)) return c.json({ error: 'Please enter a valid email address.' }, 400);
      const tsToken = c.req.header('cf-turnstile-response') || b.turnstileToken;
      if (!(await verifyTurnstile(c.env, tsToken, ip))) return c.json({ error: 'Please complete the security check.' }, 403);
    }

    if (!(await checkRate(c.env, `otp-send-ip:${ip}`, 10, 600))) {
      return c.json({ error: 'Too many code requests. Please wait a few minutes.' }, 429);
    }
    if (!emailConfigured(c.env) && !devEcho(c.env)) {
      return c.json({ error: 'Email codes are not available yet. Please use password or Google sign-in.', code: 'otp_not_configured' }, 503);
    }

    const path = await docPath(purpose, email);
    const now = Date.now();
    const prev = await getDoc(c.env, path);
    if (prev) {
      const wait = Math.ceil((Number(prev.lastSentAt || 0) + RESEND_AFTER_SEC * 1000 - now) / 1000);
      if (wait > 0) return c.json({ error: `Please wait ${wait}s before asking for a new code.`, retryAfter: wait }, 429);
      const inWindow = now - Number(prev.windowStart || 0) < 3600_000;
      if (inWindow && Number(prev.sendCount || 0) >= MAX_SENDS_PER_HOUR) {
        return c.json({ error: 'Too many codes for this email. Please try again in an hour.' }, 429);
      }
    }
    const inWindow = prev && now - Number(prev.windowStart || 0) < 3600_000;
    const code = sixDigits();
    await setDoc(c.env, path, {
      purpose,
      codeHash: await codeHash(c.env, path, code),
      expiresAt: now + CODE_TTL_MIN * 60_000,
      attempts: 0,
      lastSentAt: now,
      windowStart: inWindow ? Number(prev!.windowStart) : now,
      sendCount: inWindow ? Number(prev!.sendCount || 0) + 1 : 1,
      uid: purpose === 'verify' ? user!.uid : null,
    });

    if (emailConfigured(c.env)) {
      const m = otpEmail(code, purpose, CODE_TTL_MIN);
      try {
        await sendEmail(c.env, email, m.subject, m.html, m.text);
      } catch (err) {
        console.error('[otp] send failed:', (err as Error).message);
        await deleteDoc(c.env, path).catch(() => {});
        return c.json({ error: 'Could not send the email right now. Please try again.' }, 502);
      }
    }
    return c.json({
      success: true,
      expiresIn: CODE_TTL_MIN * 60,
      resendIn: RESEND_AFTER_SEC,
      ...(devEcho(c.env) && !emailConfigured(c.env) ? { devCode: code } : {}),
    });
  });

  /** Check a code. Body: { purpose, code, email? (login only) } */
  api.post('/auth/email-otp/verify', optionalAuth, async (c) => {
    const b = await readBody(c);
    const purpose: Purpose = b.purpose === 'verify' ? 'verify' : 'login';
    const code = String(b.code ?? '').replace(/\D/g, '');
    if (code.length !== 6) return c.json({ error: 'Enter the 6-digit code.' }, 400);
    const ip = c.req.header('CF-Connecting-IP') || 'local';
    if (!(await checkRate(c.env, `otp-verify-ip:${ip}`, 30, 600))) {
      return c.json({ error: 'Too many attempts. Please wait a few minutes.' }, 429);
    }

    const user = c.var.user;
    let email: string;
    if (purpose === 'verify') {
      if (!user) return c.json({ error: 'Please sign in first.' }, 401);
      email = user.email;
    } else {
      email = normEmail(b.email);
      if (!EMAIL_RE.test(email)) return c.json({ error: 'Please enter a valid email address.' }, 400);
    }

    const path = await docPath(purpose, email);
    const doc = await getDoc(c.env, path);
    const invalid = () => c.json({ error: 'That code is wrong or has expired. Ask for a new one.' }, 400);
    if (!doc || Number(doc.expiresAt || 0) < Date.now()) return invalid();
    if (purpose === 'verify' && doc.uid !== user!.uid) return invalid();

    // Count the attempt atomically before comparing, so parallel guesses cannot bypass the limit.
    const { attempts } = await incrementDoc(c.env, path, { attempts: 1 });
    if (attempts > MAX_ATTEMPTS) {
      await deleteDoc(c.env, path).catch(() => {});
      return c.json({ error: 'Too many wrong codes. Ask for a new one.' }, 429);
    }
    if ((await codeHash(c.env, path, code)) !== doc.codeHash) {
      return c.json({ error: 'That code is wrong. Please check and try again.', attemptsLeft: MAX_ATTEMPTS - attempts }, 400);
    }
    await deleteDoc(c.env, path); // single use

    if (purpose === 'verify') {
      await markEmailVerified(c.env, user!.uid);
      return c.json({ success: true, emailVerified: true });
    }

    // login: find or create the Firebase account for this email
    let account = await getUserByEmail(c.env, email);
    let isNewUser = false;
    if (account?.disabled) return c.json({ error: 'This account has been disabled. Please contact support.' }, 403);
    if (!account) {
      await createVerifiedUser(c.env, email);
      account = await getUserByEmail(c.env, email);
      isNewUser = true;
    } else if (!account.emailVerified) {
      // Email ownership is now proven; drop any password set by whoever created the
      // unverified account (prevents account pre-hijacking), like Firebase email-link sign-in.
      await markEmailVerified(c.env, account.uid, true);
    }
    if (!account) return c.json({ error: 'Could not sign you in. Please try again.' }, 500);
    const customToken = await createCustomToken(c.env, account.uid);
    return c.json({ success: true, customToken, isNewUser });
  });
}
