import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { registerRoutes } from './routes';
import { runDaily } from './cron';

const app = new Hono<AppEnv>();
const api = new Hono<AppEnv>();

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
app.notFound(async (c) => {
  const assets = (c.env as Env).ASSETS;
  if (assets && !c.req.path.startsWith('/api/')) return assets.fetch(c.req.raw);
  return c.json({ error: 'Not found' }, 404);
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
