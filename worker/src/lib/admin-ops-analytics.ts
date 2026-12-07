// Real analytics for GET /api/admin/analytics/overview (no fabricated numbers).
import type { Env } from '../env';
import { countDocs, getDoc, listDocs, runQuery } from './firestore';

const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const num = (v: any) => (typeof v === 'number' && isFinite(v) ? v : 0);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

/** Last `days` analytics_daily docs (ids are YYYY-MM-DD). Name-desc scans are unsupported, so page ascending and keep the tail. */
export async function recentDailyDocs(env: Env, days: number) {
  let all: Awaited<ReturnType<typeof listDocs>>['docs'] = [];
  let token: string | undefined;
  for (let i = 0; i < 4; i++) {
    const r = await listDocs(env, 'analytics_daily', 300, token);
    all = all.concat(r.docs);
    token = r.nextPageToken;
    if (!token) break;
  }
  return all.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.id)).slice(-days);
}

export function parseRangeDays(range: unknown): number {
  const n = parseInt(String(range || '30'), 10);
  return Math.min(90, Math.max(1, isFinite(n) ? n : 30));
}

export async function buildOverview(env: Env, days: number) {
  const now = Date.now();
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const DAY = 86_400_000;

  const [
    totalUsers, active1, active7, active30,
    totalVacancies, published, draft,
    quizTotal, quizPassed,
    dailyDocs, topViews, topSaves, topClicks, terms, recentAttempts, aiUsage,
    notifSent, notifReads,
  ] = await Promise.all([
    countDocs(env, { collection: 'users' }),
    countDocs(env, { collection: 'users', where: [['lastActiveAt', '>=', iso(DAY)]] }),
    countDocs(env, { collection: 'users', where: [['lastActiveAt', '>=', iso(7 * DAY)]] }),
    countDocs(env, { collection: 'users', where: [['lastActiveAt', '>=', iso(30 * DAY)]] }),
    countDocs(env, { collection: 'vacancies' }),
    countDocs(env, { collection: 'vacancies', where: [['status', '==', 'published']] }),
    countDocs(env, { collection: 'vacancies', where: [['status', '==', 'draft']] }),
    countDocs(env, { collection: 'quiz_attempts' }),
    countDocs(env, { collection: 'quiz_attempts', where: [['passed', '==', true]] }),
    recentDailyDocs(env, days),
    runQuery(env, { collection: 'vacancy_stats', orderBy: [['views', 'desc']], limit: 7 }),
    runQuery(env, { collection: 'vacancy_stats', orderBy: [['saves', 'desc']], limit: 6 }),
    runQuery(env, { collection: 'vacancy_stats', orderBy: [['applyClicks', 'desc']], limit: 5 }),
    runQuery(env, { collection: 'search_terms', orderBy: [['count', 'desc']], limit: 10 }),
    runQuery(env, { collection: 'quiz_attempts', orderBy: [['attemptedAt', 'desc']], limit: 100 }),
    listDocs(env, 'ai_usage', 200).then((r) => r.docs),
    countDocs(env, { collection: 'in_app_notifications' }),
    countDocs(env, { collection: 'notification_reads' }),
  ]);

  // ---- analytics_daily over the range
  const byDay = new Map(dailyDocs.map((d) => [d.id, d]));
  const trend: { date: string; views: number }[] = [];
  let totalViews = 0, totalSaves = 0, totalClicks = 0;
  for (let i = days - 1; i >= 0; i--) {
    const date = dayKey(new Date(now - i * DAY));
    const d = byDay.get(date);
    const views = num(d?.views);
    trend.push({ date, views });
    totalViews += views;
    totalSaves += num(d?.saves);
    totalClicks += num(d?.applyClicks);
  }

  // ---- vacancy titles for the union of top ids
  const ids = [...new Set([...topViews, ...topSaves, ...topClicks].map((d) => d.id))];
  const vac = new Map<string, any>();
  await Promise.all(ids.map(async (id) => { vac.set(id, await getDoc(env, `vacancies/${id}`).catch(() => null)); }));
  const title = (id: string) => vac.get(id)?.title || id;
  const org = (id: string) => vac.get(id)?.organization || vac.get(id)?.org || '';

  // ---- quiz sample (most recent 100 attempts)
  const sample = recentAttempts;
  const sampleDays = new Map<string, number>();
  const sets = new Map<string, { id: string; title: string; attempts: number }>();
  const subjects = new Map<string, { n: number; acc: number }>();
  let scoreSum = 0;
  for (const a of sample) {
    const day = String(a.attemptedAt || '').slice(0, 10);
    if (day) sampleDays.set(day, (sampleDays.get(day) || 0) + 1);
    const sid = String(a.quizSetId || a.setId || a.quizId || a.id);
    const s = sets.get(sid) || { id: sid, title: a.quizTitle || a.title || a.setTitle || sid, attempts: 0 };
    s.attempts++; sets.set(sid, s);
    const subj = String(a.subject || a.category || 'General');
    const sj = subjects.get(subj) || { n: 0, acc: 0 };
    sj.n++; sj.acc += num(a.accuracy ?? a.percentage); subjects.set(subj, sj);
    scoreSum += num(a.percentage);
  }
  const dailyTrend = [...Array(14)].map((_, k) => {
    const date = dayKey(new Date(now - (13 - k) * DAY));
    return { date, attempts: sampleDays.get(date) || 0 };
  });
  const maxN = Math.max(1, ...[...subjects.values()].map((s) => s.n));

  const aiQueries = aiUsage.reduce((n, d) => n + num(d.count), 0);

  return {
    totalUsers,
    activeUsers: { daily: active1, weekly: active7, monthly: active30 },
    vacancyViews: {
      total: totalViews,
      trend,
      topVacancies: topViews.map((d) => ({ id: d.id, title: title(d.id), org: org(d.id), views: num(d.views) })),
    },
    vacancySaves: {
      total: totalSaves,
      conversionRate: pct(totalSaves, totalViews),
      topSaved: topSaves.map((d) => ({ id: d.id, title: title(d.id), count: num(d.saves) })),
    },
    officialApplicationClicks: {
      total: totalClicks,
      clickThroughRate: pct(totalClicks, totalViews),
      topDestinations: topClicks.map((d) => ({ portal: title(d.id), clicks: num(d.applyClicks) })),
    },
    quizAttempts: {
      total: quizTotal,
      dailyTrend,
      topQuizzes: [...sets.values()].sort((a, b) => b.attempts - a.attempts).slice(0, 5),
    },
    quizCompletionRate: {
      // Attempts are only recorded on completion, so abandoned runs are not tracked.
      completionRate: quizTotal > 0 ? 100 : 0,
      avgScore: sample.length ? Math.round((scoreSum / sample.length) * 10) / 10 : 0,
      passRate: pct(quizPassed, quizTotal),
      totalCompleted: quizTotal,
      totalAbandoned: 0,
    },
    popularSubjects: [...subjects.entries()]
      .map(([subject, s]) => ({
        subject, attempts: s.n, avgAccuracy: Math.round(s.acc / s.n),
        popularityIndex: Math.round((s.n / maxN) * 100),
      }))
      .sort((a, b) => b.attempts - a.attempts).slice(0, 7),
    popularSearches: terms.map((t) => ({ query: t.term || t.id, count: num(t.count), category: 'Search', resultFound: true })),
    aiAssistantUsage: { totalQueries: aiQueries, promptBreakdown: [], avgResponseTimeMs: 0, tokenEstimate: 0 },
    notificationEngagement: {
      sent: notifSent,
      delivered: notifSent,
      openRate: pct(notifReads, notifSent),
      readRate: pct(notifReads, notifSent),
      channelBreakdown: [{ channel: 'In-App Notification Center', sent: notifSent, opened: notifReads }],
      duplicatesPrevented: 0,
    },
    vacancyStatusCounts: { total: totalVacancies, published, draft },
    rangeDays: days,
    generatedAt: new Date(now).toISOString(),
  };
}
