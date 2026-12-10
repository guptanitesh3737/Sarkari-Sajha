// Unit tests for the branded transactional email templates and the ZeptoMail sender.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { otpEmail, linkEmail, sendEmail, emailConfigured } from '../../worker/src/lib/email';
import type { Env } from '../../worker/src/env';

const LOGO = 'https://sarkari-sajha.com/email/logo.png';
const hasNepali = (s: string) => /[ऀ-ॿ]/.test(s);

test('otpEmail (login) has code, subject, logo, wave art and Nepali text', () => {
  const m = otpEmail('123456', 'login', 10);
  assert.match(m.subject, /123456/);
  assert.match(m.subject, /sign-in/);
  assert.ok(m.html.includes('123456'));
  assert.ok(m.text.includes('123456'));
  assert.ok(m.html.includes(LOGO));
  assert.ok(m.html.includes('/email/wave.png'));
  assert.ok(m.html.includes('10 minutes'));
  assert.ok(hasNepali(m.html) && hasNepali(m.text));
});

test('otpEmail (verify) uses the verification subject and cheer art', () => {
  const m = otpEmail('123456', 'verify', 10);
  assert.match(m.subject, /123456 is your SarkariSajha verification code/);
  assert.ok(m.html.includes('123456'));
  assert.ok(m.html.includes(LOGO));
  assert.ok(m.html.includes('/email/cheer.png'));
  assert.ok(hasNepali(m.html));
});

const ART = { reset: 'think', verify: 'cheer', signin: 'wave' } as const;
for (const kind of ['reset', 'verify', 'signin'] as const) {
  test(`linkEmail (${kind}) has the link, ${ART[kind]} art, logo and Nepali text`, () => {
    const link = 'https://sarkari-sajha.com/__/auth/action?mode=x&oobCode=abc';
    const m = linkEmail(kind, link);
    assert.ok(m.subject.length > 0);
    assert.ok(m.html.includes('https://sarkari-sajha.com/__/auth/action?mode=x&amp;oobCode=abc'));
    assert.ok(m.text.includes(link));
    assert.ok(m.html.includes(`/email/${ART[kind]}.png`));
    for (const other of Object.values(ART).filter((a) => a !== ART[kind])) {
      assert.ok(!m.html.includes(`/email/${other}.png`), `unexpected ${other} art`);
    }
    assert.ok(m.html.includes(LOGO));
    assert.ok(hasNepali(m.html));
  });
}

test('linkEmail HTML-escapes quotes and angle brackets in the link', () => {
  const raw = 'https://sarkari-sajha.com/x?a="><script>alert(1)</script>';
  const m = linkEmail('reset', raw);
  assert.ok(!m.html.includes('<script>'));
  assert.ok(!m.html.includes(raw));
  assert.ok(m.html.includes('&quot;&gt;&lt;script&gt;'));
});

// --- sendEmail with a mocked fetch ---
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function mockFetch() {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    calls.push({ url: String(url), init });
    return new Response('{}', { status: 201 });
  }) as typeof fetch;
  return calls;
}

test('emailConfigured is false without ZEPTOMAIL_TOKEN', () => {
  assert.equal(emailConfigured({} as Env), false);
  assert.equal(emailConfigured({ ZEPTOMAIL_TOKEN: 'abc' } as Env), true);
});

test('sendEmail throws when not configured', async () => {
  await assert.rejects(sendEmail({} as Env, 'a@b.co', 's', '<p>h</p>', 't'));
});

test('sendEmail posts to api.zeptomail.com by default with prefixed token', async () => {
  const calls = mockFetch();
  await sendEmail({ ZEPTOMAIL_TOKEN: 'secret123' } as Env, 'user@example.com', 'Subj', '<p>h</p>', 'txt');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.zeptomail.com/v1.1/email');
  assert.equal(calls[0].init.method, 'POST');
  const h = calls[0].init.headers as Record<string, string>;
  assert.equal(h.Authorization, 'Zoho-enczapikey secret123');
  const body = JSON.parse(String(calls[0].init.body));
  assert.equal(body.from.address, 'noreply@sarkari-sajha.com');
  assert.equal(body.to[0].email_address.address, 'user@example.com');
  assert.equal(body.subject, 'Subj');
  assert.equal(body.htmlbody, '<p>h</p>');
  assert.equal(body.textbody, 'txt');
});

test('sendEmail uses ZEPTOMAIL_API_HOST and does not double the token prefix', async () => {
  const calls = mockFetch();
  await sendEmail(
    { ZEPTOMAIL_TOKEN: 'Zoho-enczapikey secret123', ZEPTOMAIL_API_HOST: 'api.zeptomail.in' } as Env,
    'user@example.com', 'Subj', '<p>h</p>', 'txt',
  );
  assert.equal(calls[0].url, 'https://api.zeptomail.in/v1.1/email');
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, 'Zoho-enczapikey secret123');
});

test('sendEmail throws on a non-OK response', async () => {
  globalThis.fetch = (async () => new Response('bad', { status: 500 })) as typeof fetch;
  await assert.rejects(sendEmail({ ZEPTOMAIL_TOKEN: 't' } as Env, 'a@b.co', 's', 'h', 't'), /500/);
});
