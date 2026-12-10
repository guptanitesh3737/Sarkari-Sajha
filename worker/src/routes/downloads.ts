import type { Context } from 'hono';
import type { App, AppEnv } from '../env';

/**
 * App downloads (/downloads/<file>.apk) served from R2 with HTTP Range support, so an interrupted
 * download on a slow mobile connection resumes instead of restarting from zero.
 *
 * Objects live in the existing AVATARS bucket under `downloads/` (upload with `npm run upload:apk`).
 * The avatar routes only ever touch `avatars/<uid>.webp`, so they cannot reach this prefix.
 * If the object is not in R2 (e.g. before the first upload) the request falls through to the
 * static asset copy in dist/downloads, so nothing breaks.
 *
 * Full-body GETs are also kept in the edge cache (per data centre; no-op on *.workers.dev).
 */
const FILES: Record<string, { contentType: string }> = {
  'SarkariSajha.apk': { contentType: 'application/vnd.android.package-archive' },
};
const CACHE_CONTROL = 'public, max-age=3600';

type Range = { offset: number; length: number };

/** Parse a single `bytes=` range. null = ignore (serve full), 'invalid' = 416. */
function parseRange(header: string | null, size: number): Range | null | 'invalid' {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null; // multi-range or unknown unit: answer with the whole file (allowed by RFC 9110)
  const [, a, b] = m;
  if (a === '' && b === '') return 'invalid';
  let start: number;
  let end: number;
  if (a === '') {
    const suffix = Number(b);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === '' ? size - 1 : Math.min(Number(b), size - 1);
  }
  if (start >= size || end < start) return 'invalid';
  return { offset: start, length: end - start + 1 };
}

const etagMatches = (header: string | null, etag: string) =>
  !!header && header.split(',').some((t) => {
    const v = t.trim().replace(/^W\//, '');
    return v === '*' || v === etag;
  });

async function serveDownload(c: Context<AppEnv>): Promise<Response> {
  const name = c.req.param('file') ?? '';
  const file = FILES[name];
  const assets = () => (c.env.ASSETS ? c.env.ASSETS.fetch(c.req.raw) : c.json({ error: 'Not found' }, 404));
  const bucket = c.env.AVATARS;
  if (!file || !bucket) return assets();

  const key = `downloads/${name}`;
  const head = await bucket.head(key).catch(() => null);
  if (!head) return assets();

  const size = head.size;
  const etag = head.httpEtag;
  const headers = new Headers({
    'Content-Type': file.contentType,
    'Content-Disposition': `attachment; filename="${name}"`,
    'Cache-Control': CACHE_CONTROL,
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Last-Modified': head.uploaded.toUTCString(),
    'X-Content-Type-Options': 'nosniff',
  });
  const req = c.req.raw;
  const isHead = req.method === 'HEAD';

  if (etagMatches(req.headers.get('If-None-Match'), etag)) return new Response(null, { status: 304, headers });

  // If-Range with a different validator means the file changed: send the whole new file.
  const ifRange = req.headers.get('If-Range');
  const rangeHeader = ifRange && ifRange.trim() !== etag && ifRange.trim() !== head.uploaded.toUTCString() ? null : req.headers.get('Range');
  const range = parseRange(rangeHeader, size);
  if (range === 'invalid') {
    headers.set('Content-Range', `bytes */${size}`);
    headers.delete('Content-Disposition');
    return new Response(null, { status: 416, headers });
  }

  if (range) {
    headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`);
    headers.set('Content-Length', String(range.length));
    if (isHead) return new Response(null, { status: 206, headers });
    const obj = await bucket.get(key, { range });
    if (!obj || !('body' in obj)) return assets();
    return new Response(obj.body, { status: 206, headers });
  }

  headers.set('Content-Length', String(size));
  if (isHead) return new Response(null, { status: 200, headers });

  // Full download: try the edge cache first (keyed by ETag, so a new upload is picked up at once).
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const cacheKey = `${new URL(req.url).origin}/downloads/${encodeURIComponent(name)}?etag=${encodeURIComponent(etag)}`;
  if (cache) {
    const hit = await cache.match(cacheKey).catch(() => undefined);
    if (hit) return new Response(hit.body, { status: 200, headers });
  }
  const obj = await bucket.get(key);
  if (!obj || !('body' in obj)) return assets();
  if (cache) {
    const [toClient, toCache] = obj.body.tee();
    c.executionCtx.waitUntil(cache.put(cacheKey, new Response(toCache, { status: 200, headers })).catch(() => {}));
    return new Response(toClient, { status: 200, headers });
  }
  return new Response(obj.body, { status: 200, headers });
}

export function registerDownloads(root: App) {
  // Hono routes HEAD to GET handlers; serveDownload answers HEAD without a body.
  root.get('/downloads/:file', serveDownload);
}
