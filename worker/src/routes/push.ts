import type { App, Env } from '../env';
import { requireAdmin, requireUser } from '../lib/auth';
import { cached, edgeCache } from '../lib/cache';
import { deleteDoc, getDoc, setDoc } from '../lib/firestore';
import { deviceId } from '../lib/fcm';
import { ANNOUNCEMENTS_CACHE_KEY, announcementSaved, loadLiveAnnouncements } from '../lib/push-triggers';
import { rateLimit } from '../lib/ratelimit';
import { safeId } from '../lib/public-vacancies';

const TOPIC_RE = /^[a-zA-Z0-9-_.~%]{1,100}$/;
const validToken = (t: unknown): t is string => typeof t === 'string' && t.length >= 20 && t.length <= 4096 && !/\s/.test(t);

/** Push devices, public announcements, and the admin hook the website calls after saving an announcement. */
export function registerPush(api: App) {
  // ---------------- announcements (public) ----------------
  api.get('/announcements', edgeCache('announcements', 60, 'public, max-age=60, stale-while-revalidate=300'), async (c) => {
    const list = await cached(c.env, ANNOUNCEMENTS_CACHE_KEY, 60, () => loadLiveAnnouncements(c.env), { swr: 3600 });
    c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return c.json(list);
  });

  // The admin panel writes announcements straight to Firestore, then calls this.
  api.post('/admin/announcements/:id/notify', requireAdmin, async (c) => {
    const id = safeId(c.req.param('id'));
    if (!id) return c.json({ error: 'Invalid announcement id.' }, 400);
    return c.json({ success: true, ...(await announcementSaved(c.env, id)) });
  });

  // ---------------- device registration (signed-in app users) ----------------
  api.post('/devices', requireUser, rateLimit(30, 60, 'devices'), async (c) => {
    const b = (await c.req.json().catch(() => null)) as Record<string, any> | null;
    if (!b || !validToken(b.token)) return c.json({ error: 'A valid push token is required.' }, 400);
    const id = await deviceId(b.token);
    const now = new Date().toISOString();
    const existing = await getDoc(c.env, `devices/${id}`).catch(() => null);
    const doc = {
      token: b.token,
      userId: c.var.user!.uid,
      platform: ['android', 'ios', 'web'].includes(b.platform) ? b.platform : 'android',
      lang: b.lang === 'np' ? 'np' : 'en',
      topics: Array.isArray(b.topics) ? b.topics.filter((t: unknown) => typeof t === 'string' && TOPIC_RE.test(t)).slice(0, 20) : [],
      deadlineReminders: b.deadlineReminders !== false,
      appVersion: typeof b.appVersion === 'string' ? b.appVersion.slice(0, 40) : undefined,
      updatedAt: now,
      createdAt: existing?.createdAt || now,
    };
    await setDoc(c.env, `devices/${id}`, doc);
    return c.json({ success: true, id });
  });

  // Sign-out: forget this device. Knowing the token is enough (it only ever removes that one device).
  const unregister = async (env: Env, token: string) => {
    if (!validToken(token)) return false;
    await deleteDoc(env, `devices/${await deviceId(token)}`).catch(() => {});
    return true;
  };
  api.delete('/devices/:token', rateLimit(30, 60, 'devices-del'), async (c) => {
    const ok = await unregister(c.env, c.req.param('token'));
    return ok ? c.json({ success: true }) : c.json({ error: 'Invalid token.' }, 400);
  });
}
