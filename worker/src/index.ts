import { getVacancies } from './lib/public-vacancies';
import { searchHTML } from './lib/search';
import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { registerRoutes } from './routes';
import { runDaily } from './cron';

/** Add a random per-response nonce to the page CSP's script-src (the policy itself is in public/_headers). */
function withCspNonce(res: Response): Response {
  const csp = res.headers.get('content-security-policy');
  if (!csp || !csp.includes("script-src 'self'")) return res;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = btoa(String.fromCharCode(...bytes));
  const out = new Response(res.body, res);
  out.headers.set('content-security-policy', csp.replace("script-src 'self'", `script-src 'self' 'nonce-${nonce}'`));
  return out;
}

const app = new Hono<AppEnv>();
const api = new Hono<AppEnv>();

// Security headers on the Worker's own responses (API, sitemap, robots, downloads). Static files get
// theirs from public/_headers. Not applied to /__/* so Firebase's own pages keep their headers.
app.use('*', async (c, next) => {
  await next();
  if (c.req.path.startsWith('/__/')) return;
  const h = c.res.headers;
  const set = (k: string, v: string) => { if (!h.has(k)) h.set(k, v); };
  try {
    set('X-Content-Type-Options', 'nosniff');
    set('Strict-Transport-Security', 'max-age=31536000');
    set('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (c.req.path.startsWith('/api/')) {
      set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
      set('X-Frame-Options', 'DENY');
    }
  } catch {
    /* immutable headers (e.g. a passed-through asset response): leave as they are */
  }
});

app.get('/quizzes', c => c.redirect('/quiz' + new URL(c.req.url).search, 308));
app.get('/quizzes/', c => c.redirect('/quiz' + new URL(c.req.url).search, 308));
registerRoutes(api, app);

api.notFound((c) => c.json({ error: 'Not found' }, 404));
app.route('/api', api);

// Firebase Auth's hosted handlers (email action links, sign-in helpers) served on our own domain:
// a pass-through to the project's default Firebase host, so links in auth emails use sarkari-sajha.com.
app.all('/__/*', (c) => {
  const u = new URL(c.req.url);
  return fetch(new Request(`https://sarkari-sanjha.firebaseapp.com${u.pathname}${u.search}`, c.req.raw));
});

// Anything else that reaches the Worker: fall through to static assets (SPA) when bound.
// HTML pages get a fresh CSP nonce, which Cloudflare copies onto the bot-detection script it injects.
app.notFound(async (c) => {
  const assets = (c.env as Env).ASSETS;
  if (!assets || c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
  const res = await assets.fetch(c.req.raw);
  if (!res.headers.get('content-type')?.includes('text/html')) return res;
  if (res.status !== 200 || c.req.method !== 'GET') return withCspNonce(res);
  return withCspNonce(await searchHTML(res, c.req.path, () => getVacancies(c.env)));
});

app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json({ error: 'Internal server error' }, 500);
});

export default {
  fetch: app.fetch,
  scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runDaily(env, event.scheduledTime));
  },
} satisfies ExportedHandler<Env>;
