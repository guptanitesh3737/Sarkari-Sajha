// Branded Firebase action emails (password reset, email verification, passwordless sign-in).
// The Worker asks Firebase for the action link (Admin `returnOobLink`, no Firebase email is sent),
// moves it onto our domain (/__/auth/* is proxied to Firebase's handler) and sends it with our own
// template through Zoho ZeptoMail. When email sending is off the client falls back to Firebase.
import type { App } from '../env';
import { optionalAuth } from '../lib/auth';
import { checkRate } from '../lib/ratelimit';
import { verifyTurnstile } from '../lib/turnstile';
import { generateOobLink, type OobRequest } from '../lib/admin-auth';
import { emailConfigured, linkEmail, sendEmail, type LinkKind } from '../lib/email';

const SITE = 'https://sarkari-sajha.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_HOSTS = new Set(['sarkari-sajha.com', 'www.sarkari-sajha.com', 'localhost', '127.0.0.1']);
const REQUEST: Record<LinkKind, OobRequest> = { reset: 'PASSWORD_RESET', verify: 'VERIFY_EMAIL', signin: 'EMAIL_SIGNIN' };

/** Keep Firebase's query (mode, oobCode, apiKey, continueUrl) but serve it from our domain. */
export function onOurDomain(link: string): string {
  const u = new URL(link);
  return `${SITE}/__/auth/action${u.search}`;
}

/** Only continue to our own site after an email link (never an arbitrary URL). */
export function safeContinueUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw) return undefined;
  try {
    const u = new URL(raw);
    return ALLOWED_HOSTS.has(u.hostname) ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function registerAuthEmailLink(api: App, _root: App) {
  /** Body: { kind: 'reset'|'verify'|'signin', email? (reset/signin), continueUrl?, turnstileToken? } */
  api.post('/auth/email-link', optionalAuth, async (c) => {
    let b: Record<string, any> = {};
    try { b = (await c.req.json()) || {}; } catch { /* empty body */ }
    const kind: LinkKind = b.kind === 'verify' ? 'verify' : b.kind === 'signin' ? 'signin' : 'reset';
    const ip = c.req.header('CF-Connecting-IP') || 'local';

    if (!emailConfigured(c.env)) return c.json({ error: 'Branded email is off.', code: 'email_not_configured' }, 503);

    let email: string;
    if (kind === 'verify') {
      const user = c.var.user;
      if (!user) return c.json({ error: 'Please sign in first.' }, 401);
      if (!user.email) return c.json({ error: 'This account has no email address.' }, 400);
      if (user.emailVerified) return c.json({ success: true, alreadyVerified: true });
      email = user.email; // never trust a body email for verification
    } else {
      email = String(b.email ?? '').trim().toLowerCase().slice(0, 254);
      if (!EMAIL_RE.test(email)) return c.json({ error: 'Please enter a valid email address.' }, 400);
      const ts = c.req.header('cf-turnstile-response') || b.turnstileToken;
      if (!(await verifyTurnstile(c.env, ts, ip))) return c.json({ error: 'Please complete the security check.' }, 403);
    }

    if (!(await checkRate(c.env, `email-link-ip:${ip}`, 10, 600))) {
      return c.json({ error: 'Too many requests. Please wait a few minutes.' }, 429);
    }
    if (!(await checkRate(c.env, `email-link:${kind}:${email}`, 3, 600))) {
      return c.json({ error: 'We already sent a few emails. Please check your inbox and Spam, or wait 10 minutes.' }, 429);
    }

    const continueUrl = safeContinueUrl(b.continueUrl) ?? (kind === 'signin' ? `${SITE}/?emailLink=1` : undefined);
    let link: string | null;
    try {
      link = await generateOobLink(c.env, REQUEST[kind], email, continueUrl);
    } catch (err) {
      console.error('[email-link] link failed:', (err as Error).message);
      return c.json({ error: 'Could not create the link. Please try again.', code: 'link_failed' }, 502);
    }
    // No account for a reset: answer the same as success so emails cannot be probed.
    if (!link) return c.json({ success: true });

    const m = linkEmail(kind, onOurDomain(link));
    try {
      await sendEmail(c.env, email, m.subject, m.html, m.text);
    } catch (err) {
      console.error('[email-link] send failed:', (err as Error).message);
      return c.json({ error: 'Could not send the email right now.', code: 'send_failed' }, 502);
    }
    return c.json({ success: true });
  });
}
