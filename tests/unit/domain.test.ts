// Guards the move to the sarkari-sajha.com custom domain: no old domains or workers.dev URLs
// should creep back into user-facing config, SEO files or the mobile app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const FILES = [
  'index.html',
  'public/robots.txt',
  'public/sitemap.xml',
  'src/utils/seo.ts',
  'worker/src/routes/public.ts',
  'worker/src/routes/admin.ts',
  'mobile/lib/config.dart',
];
const OLD = /sarkarisajha\.com|sarkarisajha\.gov\.np|workers\.dev/;
// index.html redirects visitors from *.workers.dev to the custom domain on purpose.
const allowed = (file: string, line: string) =>
  file === 'index.html' && /\\\.workers\\\.dev/.test(line) && !/sarkarisajha\.(com|gov\.np)/.test(line);

for (const file of FILES) {
  test(`${file} has no old domain or workers.dev URL`, () => {
    const bad = read(file)
      .split('\n')
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => OLD.test(line) && !allowed(file, line));
    assert.deepEqual(bad.map(({ n, line }) => `${n}: ${line.trim()}`), []);
  });
}

test('mobile siteUrl is https://sarkari-sajha.com', () => {
  assert.match(read('mobile/lib/config.dart'), /siteUrl\s*=\s*'https:\/\/sarkari-sajha\.com'/);
});

test('wrangler.jsonc routes cover sarkari-sajha.com and www', () => {
  const w = read('wrangler.jsonc');
  assert.match(w, /"pattern":\s*"sarkari-sajha\.com\/\*"/);
  assert.match(w, /"pattern":\s*"www\.sarkari-sajha\.com\/\*"/);
});
