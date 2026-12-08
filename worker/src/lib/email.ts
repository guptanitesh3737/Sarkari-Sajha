// Transactional email via Brevo (free plan: ~300 emails/day). Needs the BREVO_API_KEY and
// OTP_FROM_EMAIL secrets; the sender address must be verified in Brevo.
import type { Env } from '../env';

export const emailConfigured = (env: Env) => !!(env.BREVO_API_KEY && env.OTP_FROM_EMAIL);

export async function sendEmail(env: Env, to: string, subject: string, html: string, text: string): Promise<void> {
  if (!emailConfigured(env)) throw new Error('Email sending is not configured');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY!, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: env.OTP_FROM_EMAIL, name: env.OTP_FROM_NAME || 'SarkariSajha' },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });
  if (!res.ok) throw new Error(`Brevo send failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

/** Plain, bilingual (English + Nepali) one-time-code email. */
export function otpEmail(code: string, purpose: 'login' | 'verify', minutes: number) {
  const what = purpose === 'login' ? 'sign in to SarkariSajha' : 'verify your email on SarkariSajha';
  const whatNp = purpose === 'login' ? 'सरकारी साझामा लगइन गर्न' : 'सरकारी साझामा इमेल पुष्टि गर्न';
  const subject = `${code} is your SarkariSajha code`;
  const text =
    `Your code to ${what} is ${code}. It expires in ${minutes} minutes.\n` +
    `${whatNp} तपाईंको कोड ${code} हो। यो ${minutes} मिनेटमा समाप्त हुन्छ।\n\n` +
    `If you did not ask for this, you can ignore this email. Never share this code with anyone.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0b1220">
<div style="max-width:440px;margin:24px auto;background:#fff;border:1px solid #e6e9ef;border-radius:12px;padding:28px">
  <p style="margin:0 0 6px;font-size:14px;color:#475467">SarkariSajha</p>
  <p style="margin:0 0 18px;font-size:16px">Your code to ${esc(what)}:</p>
  <p style="margin:0 0 18px;font-size:32px;letter-spacing:8px;font-weight:700">${esc(code)}</p>
  <p style="margin:0 0 6px;font-size:14px;color:#475467">It expires in ${minutes} minutes.</p>
  <p style="margin:0 0 18px;font-size:14px;color:#475467">${esc(whatNp)} कोड: <b>${esc(code)}</b> (${minutes} मिनेट)</p>
  <p style="margin:0;font-size:12px;color:#98a2b3">If you did not ask for this, ignore this email. Never share this code with anyone.</p>
</div></body></html>`;
  return { subject, html, text };
}
