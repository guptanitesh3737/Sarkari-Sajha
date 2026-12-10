import type { Env } from './env';
import { batchWrite, runQuery, wSet, type Json } from './lib/firestore';
import { daysUntil, deadlineOf, loadOpenVacancies } from './lib/user-notify';
import { pushDeadlineReminders, pushDueAnnouncements } from './lib/push-triggers';

const MAX_WRITES = 500; // free-plan friendly cap on notifications created per run
const MAX_VACANCIES = 30; // keeps subrequests (<= 50 on the free plan) bounded
const WINDOW_DAYS = 3;

const chunk = <T>(a: T[], n: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
};

export interface DailyResult {
  vacancies: number;
  candidates: number;
  created: number;
  duplicatesSkipped: number;
  capped: boolean;
  pushed?: number;
  announcementsPushed?: number;
}

/**
 * Phase 2 deadline reminders: one in-app notification per (user, vacancy) for published vacancies whose
 * deadline falls within the next 3 days and that the user saved or applied to. Idempotent via `dedupKey`.
 * Subrequests: 1 vacancy query + 2 per 10 vacancies + 1 per 30 candidates + 1 commit (well under 50).
 */
export async function runDaily(env: Env, _scheduledTime?: number): Promise<DailyResult> {
  const result: DailyResult = { vacancies: 0, candidates: 0, created: 0, duplicatesSkipped: 0, capped: false };
  result.announcementsPushed = await pushDueAnnouncements(env).catch(() => 0);

  const vacancies = (await loadOpenVacancies(env, { max: MAX_VACANCIES, withinDays: WINDOW_DAYS })).filter((v) => deadlineOf(v));
  result.vacancies = vacancies.length;
  if (!vacancies.length) return result;
  const byId = new Map(vacancies.map((v) => [String(v.id), v]));

  // (uid, vacancyId) pairs from applications + saved_vacancies
  const pairs = new Map<string, { uid: string; vacId: string }>();
  outer: for (const ids of chunk([...byId.keys()], 10)) {
    for (const col of ['applications', 'saved_vacancies']) {
      const rows = await runQuery(env, { collection: col, where: [['vacancyId', 'in', ids]], limit: 250 });
      for (const r of rows) {
        if (!r.userId || !r.vacancyId) continue;
        pairs.set(`${r.userId}_${r.vacancyId}`, { uid: String(r.userId), vacId: String(r.vacancyId) });
        if (pairs.size >= MAX_WRITES) { result.capped = true; break outer; }
      }
    }
  }
  result.candidates = pairs.size;
  if (!pairs.size) return result;

  const keyOf = (p: { uid: string; vacId: string }) => `${p.uid}_${p.vacId}_cron_deadline`;
  const existing = new Set<string>();
  for (const keys of chunk([...pairs.values()].map(keyOf), 30)) {
    const rows = await runQuery(env, { collection: 'in_app_notifications', where: [['dedupKey', 'in', keys]], limit: keys.length });
    for (const r of rows) existing.add(String(r.dedupKey));
  }

  const now = new Date().toISOString();
  const notifs: Json[] = [];
  for (const p of pairs.values()) {
    const dedupKey = keyOf(p);
    if (existing.has(dedupKey)) { result.duplicatesSkipped++; continue; }
    const vac = byId.get(p.vacId)!;
    const dl = deadlineOf(vac);
    const days = daysUntil(dl);
    const label = days <= 0 ? 'closes today' : days === 1 ? '1 day left' : `${days} days left`;
    notifs.push({
      id: `notif_cron_${p.uid}_${p.vacId}`,
      userId: p.uid,
      title: `Deadline approaching (${label}): ${vac.title}`,
      titleNp: `अन्तिम म्याद नजिकिँदै: ${vac.titleNp || vac.title}`,
      message: `You saved or applied to ${vac.organization || vac.org}. Application deadline: ${dl}.`,
      type: 'deadline_reminder',
      priority: 'urgent',
      vacancyId: p.vacId,
      vacancyTitle: vac.title,
      deadline: dl,
      daysRemaining: days,
      channelsDispatched: ['in_app'],
      isRead: false,
      createdAt: now,
      dedupKey,
      actionUrl: `/vacancy/${p.vacId}`,
    });
  }
  if (notifs.length) await batchWrite(env, notifs.slice(0, MAX_WRITES).map((n) => wSet(env, `in_app_notifications/${n.id}`, n)));
  result.created = Math.min(notifs.length, MAX_WRITES);
  // Push the new reminders to the users' registered app devices (never fails the run).
  const push = await pushDeadlineReminders(env, notifs.slice(0, MAX_WRITES)).catch((e) => {
    console.warn('[cron] reminder push failed', String(e).slice(0, 200));
    return { users: 0, pushed: 0 };
  });
  result.pushed = push.pushed;
  console.log('[cron] deadline reminders', JSON.stringify(result));
  return result;
}
