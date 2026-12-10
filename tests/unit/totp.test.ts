import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base32Decode, base32Encode, hotp, makeBackupCodes, otpauthUrl, seal, unseal, verifyTotp } from '../../worker/src/lib/totp';

// RFC 6238 appendix B (SHA-1 seed), last 6 of the 8-digit values.
const SEED = new TextEncoder().encode('12345678901234567890');

test('HOTP/TOTP match the RFC 6238 test vectors', async () => {
  assert.equal(await hotp(SEED, Math.floor(59 / 30)), '287082');
  assert.equal(await hotp(SEED, Math.floor(1111111109 / 30)), '081804');
  assert.equal(await hotp(SEED, Math.floor(1234567890 / 30)), '005924');
  assert.equal(await hotp(SEED, Math.floor(2000000000 / 30)), '279037');
});

test('verifyTotp accepts ±1 step, refuses reuse and junk', async () => {
  const now = 1111111109 * 1000;
  const step = Math.floor(1111111109 / 30);
  assert.equal(await verifyTotp(SEED, '081804', -1, now), step);
  assert.equal(await verifyTotp(SEED, await hotp(SEED, step - 1), -1, now), step - 1);
  assert.equal(await verifyTotp(SEED, await hotp(SEED, step + 1), -1, now), step + 1);
  assert.equal(await verifyTotp(SEED, await hotp(SEED, step - 2), -1, now), null, 'too old');
  assert.equal(await verifyTotp(SEED, '081804', step, now), null, 'already used');
  assert.equal(await verifyTotp(SEED, '12345', -1, now), null);
  assert.equal(await verifyTotp(SEED, 'abcdef', -1, now), null);
});

test('base32 round trip and otpauth URL', () => {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
  assert.equal(base32Encode(new TextEncoder().encode('foobar')), 'MZXW6YTBOI');
  const u = new URL(otpauthUrl('ABC', 'a@b.com'));
  assert.equal(u.protocol, 'otpauth:');
  assert.equal(u.searchParams.get('secret'), 'ABC');
  assert.equal(u.searchParams.get('issuer'), 'SarkariSajha Admin');
});

test('sealed secrets decrypt only with the same key and uid', async () => {
  const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const other = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const sealed = await seal(key, SEED, 'uid-1');
  assert.deepEqual(await unseal(key, sealed, 'uid-1'), SEED);
  await assert.rejects(unseal(key, sealed, 'uid-2'));
  await assert.rejects(unseal(other, sealed, 'uid-1'));
});

test('backup codes are unique and well formed', () => {
  const codes = makeBackupCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  for (const c of codes) assert.match(c, /^[a-z0-9]{4}-[a-z0-9]{4}$/);
});
