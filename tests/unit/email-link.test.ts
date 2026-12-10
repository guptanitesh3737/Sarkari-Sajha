// Unit tests for the email-link URL helpers (domain rewrite + continueUrl allow-list).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onOurDomain, safeContinueUrl } from '../../worker/src/routes/auth-email-link';

test('onOurDomain moves a firebaseapp.com action link to our domain, same query', () => {
  const q = '?mode=resetPassword&oobCode=ABC123&apiKey=KEY&continueUrl=https%3A%2F%2Fsarkari-sajha.com%2F&lang=en';
  const out = onOurDomain(`https://sarkari-sajha-prod.firebaseapp.com/__/auth/action${q}`);
  assert.equal(out, `https://sarkari-sajha.com/__/auth/action${q}`);
  const u = new URL(out);
  assert.equal(u.searchParams.get('oobCode'), 'ABC123');
  assert.equal(u.searchParams.get('mode'), 'resetPassword');
});

test('safeContinueUrl keeps our own hosts', () => {
  for (const url of [
    'https://sarkari-sajha.com/?emailLink=1',
    'https://www.sarkari-sajha.com/profile',
    'http://localhost:5173/login',
    'http://127.0.0.1:8787/',
  ]) {
    assert.equal(safeContinueUrl(url), new URL(url).toString(), url);
  }
});

test('safeContinueUrl rejects other hosts, javascript:, garbage and non-strings', () => {
  for (const bad of [
    'https://evil.com/',
    'https://sarkari-sajha.com.evil.com/',
    'https://evilsarkari-sajha.com/',
    'javascript:alert(1)',
    'not a url',
    '//evil.com',
    '',
    undefined,
    null,
    42,
    { href: 'https://sarkari-sajha.com/' },
  ]) {
    assert.equal(safeContinueUrl(bad), undefined, String(bad));
  }
});
