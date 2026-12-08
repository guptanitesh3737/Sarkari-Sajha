import type { App } from '../env';
import { requireUser } from '../lib/auth';
import { setDoc } from '../lib/firestore';

/**
 * Profile photos in R2. The browser compresses every photo to a small square WebP
 * (256 px, ~10–40 KB) before upload; the server only accepts that: WebP bytes, at most 200 KB.
 * Stored as avatars/{uid}.webp (one per user, overwritten) and served from /api/avatars/{uid}.webp.
 */
const MAX_BYTES = 200 * 1024;
const FILE_RE = /^([A-Za-z0-9_-]{1,128})\.webp$/;

const isWebp = (b: Uint8Array) =>
  b.length > 12 &&
  b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
  b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50; // WEBP

export function registerAvatar(api: App) {
  api.post('/profile/photo', requireUser, async (c) => {
    const bucket = c.env.AVATARS;
    if (!bucket) return c.json({ error: 'Photo upload is not available yet.' }, 503);
    const declared = Number(c.req.header('Content-Length') || 0);
    if (declared > MAX_BYTES) return c.json({ error: 'Photo is too large.' }, 413);
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length > MAX_BYTES) return c.json({ error: 'Photo is too large.' }, 413);
    if (!isWebp(bytes)) return c.json({ error: 'Photo must be a WebP image.' }, 415);

    const uid = c.var.user!.uid;
    await bucket.put(`avatars/${uid}.webp`, bytes, {
      httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' },
    });
    const photoUrl = `/api/avatars/${uid}.webp?v=${Date.now()}`;
    const now = new Date().toISOString();
    await setDoc(c.env, `users/${uid}`, { photoUrl, updatedAt: now }, { merge: true });
    return c.json({ photoUrl, bytes: bytes.length });
  });

  api.delete('/profile/photo', requireUser, async (c) => {
    const uid = c.var.user!.uid;
    if (c.env.AVATARS) await c.env.AVATARS.delete(`avatars/${uid}.webp`);
    await setDoc(c.env, `users/${uid}`, { photoUrl: '', updatedAt: new Date().toISOString() }, { merge: true });
    return c.json({ success: true });
  });

  api.get('/avatars/:file', async (c) => {
    const m = FILE_RE.exec(c.req.param('file'));
    if (!m || !c.env.AVATARS) return c.json({ error: 'Not found' }, 404);
    const obj = await c.env.AVATARS.get(`avatars/${m[1]}.webp`);
    if (!obj) return c.json({ error: 'Not found' }, 404);
    // URLs carry ?v=<upload time>, so a new photo gets a new URL and the old one can be cached for long.
    return new Response(obj.body, {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        ETag: obj.httpEtag,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
}
