// What gets pushed, and when. Every trigger is idempotent (pushOnce) and never throws.
import type { Env } from '../env';
import { getDoc, getDocs, runQuery, type Json } from './firestore';
import { pushOnce, sendToTokens, sendToTopic, topicSafe, type PushContent, type PushResult } from './fcm';
import { invalidate } from './cache';

export const ANNOUNCEMENTS_CACHE_KEY = 'announcements:active';

const OPEN = new Set(['published', 'closing_soon']);
/** A notice readers can still apply to (not draft / review / expired / archived / demo). */
export const isOpenVacancy = (v: Json | null | undefined) =>
  !!v && v.isDemo !== true && OPEN.has(String(v.status || '').toLowerCase());

const postsLabel = (n: number, np: boolean) => (np ? `${n} पद` : `${n} ${n === 1 ? 'post' : 'posts'}`);

/** New vacancy went live: `vacancies` topic, in each reader's language. */
export function vacancyContent(v: Json): PushContent {
  const org = String(v.organization || v.org || '');
  const posts = Number(v.number_of_posts ?? v.posts ?? 0);
  const dl = String(v.application_deadline || v.deadline || '');
  const parts = (np: boolean) =>
    [org, posts > 0 ? postsLabel(posts, np) : '', dl ? (np ? `अन्तिम मिति ${dl}` : `Apply by ${dl}`) : ''].filter(Boolean).join(' · ');
  return {
    type: 'vacancy',
    id: String(v.id),
    route: `/vacancy/${v.id}`,
    title: `New vacancy: ${v.title}`,
    titleNp: `नयाँ विज्ञापन: ${v.titleNp || v.title}`,
    body: parts(false),
    bodyNp: parts(true),
  };
}

/**
 * Call after a vacancy write. Pushes only when it is newly open (it was not open before, or is new)
 * and has never been pushed, so editing an old notice never re-notifies anyone.
 */
export async function pushNewVacancy(env: Env, before: Json | null, after: Json): Promise<PushResult | null> {
  if (!isOpenVacancy(after) || isOpenVacancy(before)) return null;
  return pushOnce(env, `vacancy_${after.id}`, `New vacancy: ${after.title}`, () => sendToTopic(env, 'vacancies', vacancyContent(after)));
}

// ---------------------------------------------------------------- announcements
const time = (s: unknown) => {
  const t = Date.parse(String(s || ''));
  return Number.isNaN(t) ? null : t;
};

/** Published, already started, not expired. */
export function isLiveAnnouncement(a: Json, now = Date.now()): boolean {
  if (String(a.status) !== 'PUBLISHED') return false;
  const start = time(a.publish_at);
  const end = time(a.expires_at);
  if (start !== null && start > now) return false;
  if (end !== null && end < now) return false;
  return true;
}

/** Fields the website strip / admin use (no counters or author). */
export function publicAnnouncement(a: Json): Json {
  const keys = ['id', 'title', 'short_description', 'full_content', 'banner_url', 'priority', 'target_audience',
    'CTA_text', 'CTA_url', 'publish_at', 'expires_at', 'status', 'popup_enabled', 'createdAt', 'updatedAt'];
  const out: Json = {};
  for (const k of keys) if (a[k] !== undefined && a[k] !== null && a[k] !== '') out[k] = a[k];
  return out;
}

const PRIORITY: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
export async function loadLiveAnnouncements(env: Env): Promise<Json[]> {
  const rows = await runQuery(env, { collection: 'announcements', where: [['status', '==', 'PUBLISHED']], limit: 100 });
  const now = Date.now();
  return rows
    .filter((a) => isLiveAnnouncement(a, now) && a.isDemo !== true)
    .sort((a, b) => (PRIORITY[a.priority] ?? 2) - (PRIORITY[b.priority] ?? 2) || String(b.publish_at || b.createdAt || '').localeCompare(String(a.publish_at || a.createdAt || '')))
    .map(publicAnnouncement);
}

export async function pushAnnouncement(env: Env, a: Json): Promise<PushResult | null> {
  if (!isLiveAnnouncement(a) || a.isDemo === true) return null;
  const body = String(a.short_description || a.full_content || '').trim() || 'Tap to read the announcement.';
  return pushOnce(env, `announcement_${a.id}`, `Announcement: ${a.title}`, () =>
    sendToTopic(env, 'all', { type: 'announcement', id: String(a.id), route: '/announcements', title: String(a.title), body }));
}

/** Admin saved an announcement on the website (direct Firestore write): refresh the cache and push if it is live. */
export async function announcementSaved(env: Env, id: string): Promise<{ pushed: boolean; reason: string }> {
  await invalidate(env, ANNOUNCEMENTS_CACHE_KEY);
  const a = await getDoc(env, `announcements/${id}`);
  if (!a) return { pushed: false, reason: 'not_found' };
  if (String(a.status) !== 'PUBLISHED') return { pushed: false, reason: 'not_published' };
  if (!isLiveAnnouncement(a)) return { pushed: false, reason: 'not_in_date' };
  const r = await pushAnnouncement(env, a);
  return r ? { pushed: true, reason: r.dryRun ? 'dry_run' : 'sent' } : { pushed: false, reason: 'already_pushed' };
}

/** Cron: scheduled announcements that went live in the last 2 days and were never pushed. */
export async function pushDueAnnouncements(env: Env): Promise<number> {
  const rows = await runQuery(env, { collection: 'announcements', where: [['status', '==', 'PUBLISHED']], limit: 100 }).catch(() => []);
  const since = Date.now() - 2 * 86_400_000;
  let n = 0;
  for (const a of rows) {
    const start = time(a.publish_at) ?? time(a.createdAt);
    if (start === null || start < since || !isLiveAnnouncement(a)) continue;
    if (await pushAnnouncement(env, a)) n++;
    if (n >= 3) break;
  }
  if (n) await invalidate(env, ANNOUNCEMENTS_CACHE_KEY);
  return n;
}

// ---------------------------------------------------------------- admin broadcast
export function broadcastRoute(n: Json): string {
  if (n.vacancyId) return `/vacancy/${n.vacancyId}`;
  if (n.quizSetId) return '/quiz';
  return '/notifications';
}

export async function pushBroadcast(env: Env, n: Json): Promise<PushResult | null> {
  return pushOnce(env, `broadcast_${n.id}`, `Broadcast: ${n.title}`, () =>
    sendToTopic(env, 'all', {
      type: 'broadcast',
      id: String(n.vacancyId || n.quizSetId || n.id),
      route: broadcastRoute(n),
      title: String(n.title),
      titleNp: n.titleNp ? String(n.titleNp) : undefined,
      body: String(n.message),
      bodyNp: n.messageNp ? String(n.messageNp) : undefined,
    }));
}

// ---------------------------------------------------------------- quiz / exams
export async function pushNewQuizSet(env: Env, set: Json): Promise<PushResult | null> {
  if (set.isDailyQuiz) return null; // daily quizzes are routine; no push
  const slug = topicSafe(String(set.examProfile || ''));
  const topics = slug ? ['exams', `exam_${slug}`] : ['exams'];
  return pushOnce(env, `quizset_${set.id}`, `New practice set: ${set.title}`, () =>
    sendToTopic(env, topics, {
      type: 'quiz',
      id: String(set.id),
      route: slug ? `/quiz/exam/${slug}` : '/quiz',
      title: `New practice set: ${set.title}`,
      titleNp: `नयाँ अभ्यास सेट: ${set.titleNp || set.title}`,
      body: `${set.totalQuestions || 0} question${set.totalQuestions === 1 ? '' : 's'} · ${set.timeLimitMinutes || 15} min`,
      bodyNp: `${set.totalQuestions || 0} प्रश्न · ${set.timeLimitMinutes || 15} मिनेट`,
    }));
}

export async function pushNewExamProfile(env: Env, p: Json): Promise<PushResult | null> {
  return pushOnce(env, `examprofile_${p.id}`, `New exam: ${p.name}`, () =>
    sendToTopic(env, 'exams', {
      type: 'exam',
      id: String(p.id),
      route: '/quiz',
      title: `New exam added: ${p.name}`,
      titleNp: `नयाँ परीक्षा थपियो: ${p.nameNp || p.name}`,
      body: String(p.organization || 'Practise it now on SarkariSajha.'),
    }));
}

// ---------------------------------------------------------------- deadline reminders (cron)
const MAX_REMINDER_PUSHES = 25; // FCM sends per cron run (free-plan subrequest budget)

/**
 * Push the reminders the cron just created to each user's registered devices, one push per user,
 * respecting the user's `jobAlertPreferences.channels.push` and the device's own reminder switch.
 */
export async function pushDeadlineReminders(env: Env, notifs: Json[]): Promise<{ users: number; pushed: number }> {
  const byUser = new Map<string, Json[]>();
  for (const n of notifs) if (n.userId) byUser.set(n.userId, [...(byUser.get(n.userId) || []), n]);
  const uids = [...byUser.keys()].slice(0, 90);
  if (!uids.length) return { users: 0, pushed: 0 };

  const devices: Json[] = [];
  for (let i = 0; i < uids.length; i += 30) {
    devices.push(...(await runQuery(env, { collection: 'devices', where: [['userId', 'in', uids.slice(i, i + 30)]], limit: 300 }).catch(() => [])));
  }
  const wanted = devices.filter((d) => d.token && d.deadlineReminders !== false);
  if (!wanted.length) return { users: 0, pushed: 0 };
  const profiles = await getDocs(env, [...new Set(wanted.map((d) => `users/${d.userId}`))]).catch(() => [] as Json[]);
  const pushOff = new Set(profiles.filter((p) => p.jobAlertPreferences?.channels?.push === false).map((p) => p.id));

  let pushed = 0;
  let users = 0;
  for (const uid of uids) {
    if (pushOff.has(uid)) continue;
    const mine = wanted.filter((d) => d.userId === uid);
    if (!mine.length) continue;
    if (pushed + mine.length > MAX_REMINDER_PUSHES) break;
    const list = byUser.get(uid)!;
    const one = list[0];
    const content: PushContent =
      list.length === 1
        ? {
            type: 'deadline_reminder',
            id: String(one.vacancyId),
            route: `/vacancy/${one.vacancyId}`,
            title: one.daysRemaining <= 0 ? 'Last day to apply' : `${one.daysRemaining} day${one.daysRemaining === 1 ? '' : 's'} left to apply`,
            titleNp: one.daysRemaining <= 0 ? 'आज दरखास्तको अन्तिम दिन' : `दरखास्त दिन ${one.daysRemaining} दिन बाँकी`,
            body: `${one.vacancyTitle} · deadline ${one.deadline}`,
            bodyNp: `${one.vacancyTitle} · अन्तिम मिति ${one.deadline}`,
          }
        : {
            type: 'deadline_reminder',
            route: '/notifications',
            title: `${list.length} saved jobs close soon`,
            titleNp: `सेभ गरिएका ${list.length} वटा जागिरको म्याद सकिँदैछ`,
            body: list.map((n) => n.vacancyTitle).slice(0, 3).join(' · '),
          };
    const r = await sendToTokens(env, mine.map((d) => ({ token: d.token, docId: d.id, lang: d.lang })), content);
    pushed += r.sent;
    users++;
  }
  return { users, pushed };
}
