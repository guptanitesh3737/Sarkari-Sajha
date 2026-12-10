// Transactional email via Zoho ZeptoMail (Zoho's email API for app mail such as sign-in codes).
// Needs the ZEPTOMAIL_TOKEN secret (Send Mail token of a ZeptoMail "Mail Agent"); the sender domain
// (sarkari-sajha.com) must be verified in that Mail Agent. Sender: OTP_FROM_EMAIL / OTP_FROM_NAME.
import type { Env } from '../env';

const fromEmail = (env: Env) => env.OTP_FROM_EMAIL || 'noreply@sarkari-sajha.com';
export const emailConfigured = (env: Env) => !!env.ZEPTOMAIL_TOKEN;
export const emailSenderLabel = (env: Env) => `Zoho ZeptoMail, from ${fromEmail(env)}`;

export async function sendEmail(env: Env, to: string, subject: string, html: string, text: string): Promise<void> {
  if (!emailConfigured(env)) throw new Error('Email sending is not configured');
  // The token is shown in ZeptoMail as "Zoho-enczapikey <key>"; accept it with or without the prefix.
  const token = env.ZEPTOMAIL_TOKEN!.trim();
  const authz = token.startsWith('Zoho-enczapikey') ? token : `Zoho-enczapikey ${token}`;
  // Accounts created on zoho.in use api.zeptomail.in (set ZEPTOMAIL_API_HOST); others api.zeptomail.com.
  const host = env.ZEPTOMAIL_API_HOST || 'api.zeptomail.com';
  const res = await fetch(`https://${host}/v1.1/email`, {
    method: 'POST',
    headers: { Authorization: authz, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      from: { address: fromEmail(env), name: env.OTP_FROM_NAME || 'SarkariSajha' },
      to: [{ email_address: { address: to } }],
      subject,
      htmlbody: html,
      textbody: text,
      track_clicks: false,
      track_opens: false,
    }),
  });
  if (!res.ok) throw new Error(`ZeptoMail send failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

const SITE = 'https://sarkari-sajha.com';
const LOGO = `${SITE}/email/logo.png?v=1`;
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Devanagari',sans-serif`;
const C = { ink: '#0b1220', soft: '#475467', mute: '#98a2b3', blue: '#3b8fd6', blueDark: '#2272b8', sky: '#eef6fd', line: '#dbeafa', tint: '#f3f9fe' };

type Art = 'wave' | 'cheer' | 'think';

interface Layout {
  /** Character illustration shown at the top of the card. */
  art: Art;
  preheader: string;
  title: string;
  intro: string;
  /** Main block: a code box or a button (already HTML). */
  main: string;
  after?: string;
  titleNp: string;
  introNp: string;
  note: string;
}

/** Shared branded shell: logo, card, Nepali section, safety note, footer. Table layout for email clients. */
function layout(l: Layout): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(l.title)}</title></head>
<body style="margin:0;padding:0;background:${C.sky};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(l.preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.sky}">
<tr><td align="center" style="padding:32px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
    <tr><td style="padding:0 6px 18px"><a href="${SITE}" style="text-decoration:none"><img src="${LOGO}" width="176" height="32" alt="SarkariSajha" style="display:block;border:0;width:176px;height:auto"></a></td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${C.line};border-radius:18px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:5px;background:${C.blue};background-image:linear-gradient(90deg,${C.blue},#5ea9e2,#9fd0f5);font-size:0;line-height:0">&nbsp;</td></tr>
        <tr><td align="center" style="background:${C.tint};padding:22px 20px 0"><img src="${SITE}/email/${l.art}.png?v=1" width="132" height="132" alt="" style="display:block;border:0;width:132px;height:132px"></td></tr>
        <tr><td style="padding:30px 34px 8px;font-family:${FONT};color:${C.ink}">
          <h1 style="margin:0 0 10px;font-size:23px;line-height:1.3;font-weight:700;letter-spacing:-0.2px">${esc(l.title)}</h1>
          <p style="margin:0 0 26px;font-size:15px;line-height:1.6;color:${C.soft}">${l.intro}</p>
          ${l.main}
          ${l.after ? `<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:${C.soft}">${l.after}</p>` : ''}
        </td></tr>
        <tr><td style="padding:26px 34px 0"><div style="height:1px;background:${C.line};font-size:0;line-height:0">&nbsp;</div></td></tr>
        <tr><td style="padding:20px 34px 6px;font-family:${FONT};color:${C.ink}">
          <p style="margin:0 0 6px;font-size:15px;line-height:1.5;font-weight:700">${esc(l.titleNp)}</p>
          <p style="margin:0;font-size:14px;line-height:1.7;color:${C.soft}">${l.introNp}</p>
        </td></tr>
        <tr><td style="padding:22px 34px 32px;font-family:${FONT}">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="background:${C.tint};border-radius:12px;padding:14px 16px;font-size:12.5px;line-height:1.6;color:${C.soft}">&#128274;&nbsp; ${l.note}</td>
          </tr></table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:22px 10px 4px;font-family:${FONT};font-size:12px;line-height:1.7;color:${C.mute}">
      <a href="${SITE}" style="color:${C.soft};text-decoration:none;font-weight:600">sarkari-sajha.com</a> &nbsp;·&nbsp; Nepal government jobs, syllabus &amp; practice<br>
      This is an automatic email from noreply@sarkari-sajha.com. Replies are not read.
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

function codeBox(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:${C.tint};border:1.5px dashed #9ccbf0;border-radius:14px;padding:22px 10px">
    <div style="font-family:'SF Mono',Menlo,Consolas,'Courier New',monospace;font-size:36px;line-height:1;font-weight:700;letter-spacing:10px;color:${C.ink};padding-left:10px">${esc(code)}</div>
  </td></tr></table>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:${C.blue}">
    <a href="${esc(href)}" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;border:1px solid ${C.blueDark}">${esc(label)} &rarr;</a>
  </td></tr></table>`;
}

const SAFETY = 'If you did not ask for this, you can safely ignore this email. SarkariSajha will never ask for this code or link by phone or message. / तपाईंले माग्नुभएको होइन भने यो इमेल बेवास्ता गर्नुहोस्।';

/** One-time-code email (English + Nepali). */
export function otpEmail(code: string, purpose: 'login' | 'verify', minutes: number) {
  const login = purpose === 'login';
  const title = login ? 'Your sign-in code' : 'Confirm your email';
  const subject = `${code} is your SarkariSajha ${login ? 'sign-in' : 'verification'} code`;
  const intro = login
    ? `Enter this code on SarkariSajha to sign in. It works once and expires in <b style="color:${C.ink}">${minutes} minutes</b>.`
    : `Enter this code on SarkariSajha to confirm your email address. It expires in <b style="color:${C.ink}">${minutes} minutes</b>.`;
  const titleNp = login ? 'तपाईंको लगइन कोड' : 'तपाईंको इमेल पुष्टि गर्नुहोस्';
  const introNp = `${login ? 'सरकारी साझामा लगइन गर्न' : 'इमेल पुष्टि गर्न'} माथिको कोड <b style="color:${C.ink}">${esc(code)}</b> प्रयोग गर्नुहोस्। यो ${minutes} मिनेटमा समाप्त हुन्छ।`;
  const html = layout({ art: login ? 'wave' : 'cheer', preheader: `${code} — expires in ${minutes} minutes`, title, intro, main: codeBox(code), titleNp, introNp, note: `Never share this code with anyone. ${SAFETY}` });
  const text =
    `${title}: ${code}\nIt expires in ${minutes} minutes.\n\n` +
    `${titleNp}: ${code} (${minutes} मिनेट)\n\n` +
    `Never share this code with anyone. If you did not ask for it, ignore this email.\n— SarkariSajha · ${SITE}`;
  return { subject, html, text };
}

export type LinkKind = 'reset' | 'verify' | 'signin';

/** Action-link email (password reset, email verification, passwordless sign-in). */
export function linkEmail(kind: LinkKind, link: string) {
  const t = {
    reset: { art: 'think' as Art, subject: 'Reset your SarkariSajha password', title: 'Reset your password', intro: 'We got a request to reset the password for your SarkariSajha account. Tap the button to choose a new one.', cta: 'Choose a new password', titleNp: 'पासवर्ड रिसेट गर्नुहोस्', introNp: 'नयाँ पासवर्ड राख्न माथिको बटन थिच्नुहोस्।' },
    verify: { art: 'cheer' as Art, subject: 'Confirm your email for SarkariSajha', title: 'Confirm your email', intro: 'One quick step: confirm this email address so you get vacancy alerts and can recover your account.', cta: 'Confirm my email', titleNp: 'इमेल पुष्टि गर्नुहोस्', introNp: 'तपाईंको इमेल पुष्टि गर्न माथिको बटन थिच्नुहोस्।' },
    signin: { art: 'wave' as Art, subject: 'Your SarkariSajha sign-in link', title: 'Sign in to SarkariSajha', intro: 'Tap the button to sign in. No password needed. Open it on the same phone or computer where you asked for it.', cta: 'Sign in now', titleNp: 'सरकारी साझामा लगइन', introNp: 'लगइन गर्न माथिको बटन थिच्नुहोस्। जुन उपकरणमा माग्नुभयो, त्यहीँ खोल्नुहोस्।' },
  }[kind];
  const after = `Button not working? Copy this link into your browser:<br><a href="${esc(link)}" style="color:${C.blueDark};word-break:break-all">${esc(link)}</a>`;
  const html = layout({ art: t.art, preheader: t.intro, title: t.title, intro: kind === 'reset' ? `${t.intro} The link expires in <b style="color:${C.ink}">1 hour</b>.` : t.intro, main: button(link, t.cta), after, titleNp: t.titleNp, introNp: t.introNp, note: SAFETY });
  const text = `${t.title}\n\n${t.intro}\n\n${link}\n\n${t.titleNp}: ${t.introNp}\n\nIf you did not ask for this, ignore this email.\n— SarkariSajha · ${SITE}`;
  return { subject: t.subject, html, text };
}
