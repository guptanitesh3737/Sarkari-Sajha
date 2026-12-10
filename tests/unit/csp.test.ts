// The Content-Security-Policy (public/_headers) forbids inline scripts and inline event handlers.
// These checks fail fast if index.html grows one, instead of the live site silently losing it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');

test('index.html has no inline executable scripts', () => {
  const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs, body]) => !/\bsrc=/.test(attrs) && !/application\/ld\+json/.test(attrs) && body.trim());
  assert.deepEqual(inline.map((m) => m[0].slice(0, 60)), []);
});

test('index.html has no inline event handlers', () => {
  assert.deepEqual(html.match(/\son[a-z]+\s*=\s*["']/gi) ?? [], []);
});

test('_headers sets the security headers once, for every path', () => {
  const rule = headers.split(/\n(?=\/)/).find((b) => b.startsWith('/*\n'));
  assert.ok(rule, 'a /* rule exists');
  for (const h of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']) {
    assert.equal(headers.split(`${h}:`).length - 1, 1, `${h} appears exactly once`);
    assert.ok(rule!.includes(`${h}:`), `${h} is in the /* rule`);
  }
  const csp = rule!.match(/Content-Security-Policy: (.*)/)![1];
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp), 'no unsafe-inline scripts');
  assert.ok(csp.includes("frame-ancestors 'none'"));
  assert.ok(csp.includes('https://challenges.cloudflare.com'), 'Turnstile allowed');
});
