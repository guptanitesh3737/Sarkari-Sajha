// Shared helpers for the USER route group: notification feed, vacancy loading, matching/reminder engines.
import type { Env } from '../env';
import { batchWrite, getDoc, runQuery, wSet, type Doc, type Json, type Write } from './firestore';
import { normalizeVacancy } from '../../../src/utils/vacancyUtils';

export const DAY_MS = 86_400_000;
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const nowLogStamp = () => new Date().toISOString().replace('T', ' ').substring(0, 19);

export const DEFAULT_JOB_ALERT_PREFS: Json = {
  enabled: true,
  qualification: 'All',
  interestedFields: ['General Administration (सामान्य प्रशासन)', 'Computer Science / IT (कम्प्युटर / सूचना प्रविधि)'],
  province: 'All Nepal',
  district: 'All Districts',
  jobLevel: 'All Levels (सबै तह)',
  organizations: ['Any Organization (कुनै पनि निकाय)'],
  subjects: ['General Knowledge (GK / सामान्य ज्ञान)', 'Public Administration & Governance (शासन प्रणाली)'],
  channels: { inApp: true, email: true, push: true },
  deadlineReminders: { remind7DaysBefore: true, remind2DaysBefore: true, remind1DayBefore: true, remindDeadlineDay: true },
};

const dbDocs = (env: Env) => `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const q = (k: string) => '`' + k.replace(/[`\\]/g, '\\$&') + '`';

/** Docs of `collection` whose `userId` equals `uid` (single-field equality, no composite index). */
export const userDocs = (env: Env, collection: string, uid: string, limit = 300): Promise<Doc[]> =>
  runQuery(env, { collection, where: [['userId', '==', uid]], limit });

export const byCreatedDesc = (a: Json, b: Json) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));

/** Caller's own notifications + broadcasts ('all'), with per-user read/dismissed state applied to broadcasts. */
export async function loadUserNotifications(env: Env, uid: string): Promise<Json[]> {
  const [own, broadcasts, reads] = await Promise.all([
    userDocs(env, 'in_app_notifications', uid),
    userDocs(env, 'in_app_notifications', 'all'),
    getDoc(env, `notification_reads/${uid}`),
  ]);
  const readIds: Record<string, string> = reads?.readIds || {};
  const hiddenIds: Record<string, boolean> = reads?.hiddenIds || {};
  return [
    ...own,
    ...broadcasts.filter((n) => !hiddenIds[n.id]).map((n) => ({ ...n, isRead: !!readIds[n.id], readAt: readIds[n.id] })),
  ].sort(byCreatedDesc);
}

/** Merge nested map entries into `notification_reads/{uid}` without clobbering other ids. */
export function wReadState(env: Env, uid: string, field: 'readIds' | 'hiddenIds', entries: Record<string, string | true>): Write {
  const fields: Json = {};
  for (const [k, v] of Object.entries(entries)) fields[k] = typeof v === 'string' ? { stringValue: v } : { booleanValue: true };
  return {
    update: { name: `${dbDocs(env)}/notification_reads/${uid}`, fields: { [field]: { mapValue: { fields } } } },
    updateMask: { fieldPaths: Object.keys(entries).map((k) => `${field}.${q(k)}`) },
  };
}

export async function markNotificationRead(env: Env, uid: string, id: string): Promise<Json | null> {
  const doc = await getDoc(env, `in_app_notifications/${id}`);
  if (!doc) return null;
  const now = new Date().toISOString();
  if (doc.userId === uid) {
    await batchWrite(env, [wSet(env, `in_app_notifications/${id}`, { isRead: true, readAt: now }, true)]);
    return { ...doc, isRead: true, readAt: now };
  }
  if (doc.userId === 'all') {
    await batchWrite(env, [wReadState(env, uid, 'readIds', { [id]: now })]);
    return { ...doc, isRead: true, readAt: now };
  }
  return null;
}

export async function markAllNotificationsRead(env: Env, uid: string): Promise<void> {
  const list = (await loadUserNotifications(env, uid)).filter((n) => !n.isRead);
  if (!list.length) return;
  const now = new Date().toISOString();
  const writes: Write[] = [];
  const readIds: Record<string, string> = {};
  for (const n of list) {
    if (n.userId === uid) writes.push(wSet(env, `in_app_notifications/${n.id}`, { isRead: true, readAt: now }, true));
    else readIds[n.id] = now;
  }
  if (Object.keys(readIds).length) writes.push(wReadState(env, uid, 'readIds', readIds));
  await batchWrite(env, writes);
}

export async function deleteNotification(env: Env, uid: string, id: string): Promise<boolean> {
  const doc = await getDoc(env, `in_app_notifications/${id}`);
  if (!doc) return false;
  if (doc.userId === uid) {
    await batchWrite(env, [{ delete: `${dbDocs(env)}/in_app_notifications/${id}` }]);
    return true;
  }
  if (doc.userId === 'all') {
    await batchWrite(env, [wReadState(env, uid, 'hiddenIds', { [id]: true })]);
    return true;
  }
  return false;
}

// ---------- vacancies ----------
/** Open (published / closing soon, not past deadline) vacancies, normalized. Bounded query, no whole-collection scan. */
export async function loadOpenVacancies(env: Env, opts: { max?: number; withinDays?: number } = {}): Promise<Json[]> {
  const today = todayIso();
  const where: [string, any, any][] = [['application_deadline', '>=', today]];
  if (opts.withinDays !== undefined) where.push(['application_deadline', '<=', new Date(Date.now() + opts.withinDays * DAY_MS).toISOString().slice(0, 10)]);
  const raw = await runQuery(env, { collection: 'vacancies', where, orderBy: [['application_deadline', 'asc']], limit: opts.max ?? 150 });
  return raw
    .map((r) => normalizeVacancy(r) as any)
    .filter((v) => v.isDemo !== true && ['published', 'closing_soon'].includes(String(v.status)));
}

export const deadlineOf = (v: Json): string => v.application_deadline || v.deadline || '';
export const daysUntil = (deadline: string, today = todayIso()) =>
  Math.ceil((new Date(deadline).getTime() - new Date(today).getTime()) / DAY_MS);

const QUAL_HIERARCHY: Record<string, number> = { 'SEE/SLC': 1, '+2 High School': 2, 'Bachelor Degree': 3, 'Master Degree': 4, 'MPhil/PhD': 5 };

const channelsFor = (prefs: Json): string[] => {
  const out: string[] = [];
  if (prefs.channels?.inApp) out.push('in_app');
  if (prefs.channels?.email) out.push('email');
  if (prefs.channels?.push) out.push('push');
  return out;
};

export interface MatchResult { scanned: number; matched: number; created: Json[]; duplicatesSkipped: number; logs: Json[] }

/** Comprehensive matching engine (qualification, province, district, level, org, fields, subjects). */
export function runMatching(prefs: Json, userId: string, userEmail: string, vacancies: Json[], knownDedup: Set<string>): MatchResult {
  const res: MatchResult = { scanned: vacancies.length, matched: 0, created: [], duplicatesSkipped: 0, logs: [] };
  const userQual = prefs.qualification !== 'All' ? QUAL_HIERARCHY[prefs.qualification] || 3 : 5;
  const stamp = Date.now();

  for (const vac of vacancies) {
    let score = 0;
    const reasons: string[] = [];
    const minQual = vac.qualification || vac.minQualification || vac.qualifications?.minLevel || 'SEE/SLC';
    if (prefs.qualification === 'All' || userQual >= (QUAL_HIERARCHY[minQual] || 1)) {
      score += 25; reasons.push(`Qualification matches (${minQual})`);
    } else continue;

    if (prefs.province === 'All Nepal' || vac.province === 'All Nepal' || vac.province === prefs.province) {
      score += 20; reasons.push(`Province eligible (${vac.province})`);
    } else continue;

    if (prefs.district && prefs.district !== 'All Districts') {
      const vd = String(vac.district || '').toLowerCase();
      if (vd.includes(String(prefs.district).toLowerCase()) || vac.province === 'All Nepal' || !vac.district) {
        score += 15; reasons.push(`District aligned (${prefs.district})`);
      }
    } else score += 15;

    if (prefs.jobLevel && prefs.jobLevel !== 'All Levels (सबै तह)' && prefs.jobLevel !== 'All Levels') {
      const pl = String(prefs.jobLevel).toLowerCase();
      const vl = String(vac.job_level || vac.level || '').toLowerCase();
      if (vl && (pl.includes(vl) || vl.includes(pl.split(' ')[0]))) { score += 15; reasons.push(`Job level matches (${vac.job_level || vac.level})`); }
    } else score += 15;

    if (Array.isArray(prefs.organizations) && prefs.organizations.length && !prefs.organizations.includes('Any Organization (कुनै पनि निकाय)')) {
      const vo = String(vac.organization || vac.org || '').toLowerCase();
      if (prefs.organizations.some((o: string) => vo.includes(String(o).toLowerCase().split('(')[0].trim()))) {
        score += 15; reasons.push(`Organization preference matched (${vac.organization || vac.org})`);
      }
    } else score += 10;

    if (Array.isArray(prefs.interestedFields) && prefs.interestedFields.length) {
      const vf = String(vac.required_field || '').toLowerCase();
      const vt = String(vac.title || '').toLowerCase();
      if (prefs.interestedFields.some((f: string) => { const c = String(f).toLowerCase().split('(')[0].trim(); return vf.includes(c) || vt.includes(c); })) {
        score += 10; reasons.push('Field of interest matched');
      }
    }

    if (Array.isArray(prefs.subjects) && prefs.subjects.length) {
      const syl = (vac.syllabusPoints || []).join(' ').toLowerCase();
      const vt = String(vac.title || '').toLowerCase();
      if (prefs.subjects.some((s: string) => { const c = String(s).toLowerCase().split('(')[0].trim(); return syl.includes(c) || vt.includes(c); })) {
        score += 5; reasons.push('Curriculum subject aligned');
      }
    }

    const finalScore = Math.min(100, Math.max(60, score));
    res.matched++;

    const dedupKey = `${userId}_${vac.id}_job_match`;
    if (knownDedup.has(dedupKey)) { res.duplicatesSkipped++; continue; }
    knownDedup.add(dedupKey);

    const dl = deadlineOf(vac);
    res.created.push({
      id: `notif_match_${stamp}_${vac.id}`,
      userId,
      title: `Match Alert: ${vac.title}`,
      titleNp: `नयाँ सूचना: ${vac.titleNp || vac.title}`,
      message: `${vac.organization || vac.org} has announced ${vac.number_of_posts || vac.posts || 1} posts for ${vac.position || vac.level}. Application closes ${dl}.`,
      messageNp: `${vac.organization || vac.org} द्वारा ${vac.position || vac.level} पदका लागि विज्ञापन खुला गरिएको छ। अन्तिम म्याद: ${dl}।`,
      type: 'job_match',
      priority: finalScore >= 85 ? 'high' : 'normal',
      vacancyId: vac.id,
      vacancyTitle: vac.title,
      deadline: dl,
      matchScore: finalScore,
      channelsDispatched: channelsFor(prefs),
      isRead: false,
      createdAt: new Date().toISOString(),
      dedupKey,
      actionUrl: `/vacancy/${vac.id}`,
    });
    if (prefs.channels?.email)
      res.logs.push({ id: `log_email_${stamp}_${vac.id}`, vacancyId: vac.id, vacancyTitle: vac.title, channel: 'email', recipientPhoneOrEmail: userEmail, sentAt: nowLogStamp(), status: 'sent', triggerType: 'Instant Match Alert' });
    if (prefs.channels?.push)
      res.logs.push({ id: `log_push_${stamp}_${vac.id}`, vacancyId: vac.id, vacancyTitle: vac.title, channel: 'push', recipientPhoneOrEmail: `FCM_Browser_Token_${userId.substring(0, 8)}`, sentAt: nowLogStamp(), status: 'sent', triggerType: 'Instant Match Alert' });
  }
  return res;
}

/** Deadline reminders (7d / 2d / 1d / today) honouring the user's per-interval switches. */
export function runReminders(prefs: Json, userId: string, userEmail: string, vacancies: Json[], knownDedup: Set<string>) {
  const out = { created: [] as Json[], logs: [] as Json[], duplicatesSkipped: 0, expiredSkipped: 0 };
  const stamp = Date.now();
  const rem = prefs.deadlineReminders || {};
  for (const vac of vacancies) {
    const dl = deadlineOf(vac);
    if (!dl) continue;
    const diff = daysUntil(dl);
    if (diff < 0) { out.expiredSkipped++; continue; }
    let tag = '';
    let priority = 'normal';
    if (diff === 7 && rem.remind7DaysBefore) { tag = '7d'; priority = 'high'; }
    else if (diff === 2 && rem.remind2DaysBefore) { tag = '2d'; priority = 'urgent'; }
    else if (diff === 1 && rem.remind1DayBefore) { tag = '1d'; priority = 'urgent'; }
    else if (diff === 0 && rem.remindDeadlineDay) { tag = '0d'; priority = 'urgent'; }
    if (!tag) continue;

    const dedupKey = `${userId}_${vac.id}_reminder_${tag}`;
    if (knownDedup.has(dedupKey)) { out.duplicatesSkipped++; continue; }
    knownDedup.add(dedupKey);

    const label = diff === 0 ? 'TODAY is the deadline' : diff === 1 ? '1 day remaining' : `${diff} days remaining`;
    const labelNp = diff === 0 ? 'आज अन्तिम दिन हो' : diff === 1 ? '१ दिन मात्र बाँकी' : `${diff} दिन बाँकी`;
    out.created.push({
      id: `notif_remind_${stamp}_${vac.id}_${tag}`,
      userId,
      title: `Deadline Alert (${label}): ${vac.title}`,
      titleNp: `अन्तिम म्याद सूचना (${labelNp}): ${vac.titleNp || vac.title}`,
      message: `Application submission for ${vac.organization || vac.org} (${vac.position || vac.level}) closes on ${dl}. Double fee / late entry rules apply afterwards.`,
      messageNp: `${vac.organization || vac.org} को ${vac.position || vac.level} पदको दरखास्त बुझाउने म्याद ${dl} मा समाप्त हुँदैछ।`,
      type: 'deadline_reminder',
      priority,
      vacancyId: vac.id,
      vacancyTitle: vac.title,
      deadline: dl,
      daysRemaining: diff,
      channelsDispatched: channelsFor(prefs),
      isRead: false,
      createdAt: new Date().toISOString(),
      dedupKey,
      actionUrl: `/vacancy/${vac.id}`,
    });
    if (prefs.channels?.email)
      out.logs.push({ id: `log_remind_email_${stamp}_${vac.id}`, vacancyId: vac.id, vacancyTitle: vac.title, channel: 'email', recipientPhoneOrEmail: userEmail, sentAt: nowLogStamp(), status: 'sent', triggerType: 'Cron Match Job' });
  }
  return out;
}

/** Persist new notifications + delivery logs in one go. */
export async function saveNotifications(env: Env, notifs: Json[], logs: Json[] = []): Promise<void> {
  const writes = [
    ...notifs.map((n) => wSet(env, `in_app_notifications/${n.id}`, n)),
    ...logs.map((l) => wSet(env, `notification_logs/${l.id}`, l)),
  ];
  if (writes.length) await batchWrite(env, writes);
}
