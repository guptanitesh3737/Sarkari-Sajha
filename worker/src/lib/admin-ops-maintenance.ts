// Bounded scans for the maintenance routes (CPU-limit friendly: every collection is capped).
import type { Env } from '../env';
import { batchWrite, countDocs, runQuery, wDelete, type Doc } from './firestore';

const CAP = 300;
const lc = (v: any) => String(v ?? '').toLowerCase();

export const isDemoVacancy = (v: Doc) =>
  Boolean(v.isDemo || v.isSample || lc(v.title).includes('demo') || lc(v.title).includes('test vacancy') || lc(v.organization).includes('demo org'));
export const isDemoAlert = (a: Doc) => Boolean(a.isDemo || lc(a.title).includes('test') || lc(a.title).includes('demo'));
export const isDemoQuestion = (q: Doc) => Boolean(q.isDemo || lc(q.question).includes('test question') || lc(q.question).includes('sample demo'));
export const isDemoNotification = (n: Doc) => lc(n.title).includes('demo alert') || lc(n.title).includes('test alert');

export async function auditData(env: Env) {
  const [vacs, alerts, qs, notifs, tv, ta, tq, tn] = await Promise.all([
    runQuery(env, { collection: 'vacancies', limit: CAP }),
    runQuery(env, { collection: 'admin_alerts', limit: CAP }),
    runQuery(env, { collection: 'quiz_questions', limit: CAP }),
    runQuery(env, { collection: 'in_app_notifications', limit: CAP }),
    countDocs(env, { collection: 'vacancies' }),
    countDocs(env, { collection: 'admin_alerts' }),
    countDocs(env, { collection: 'quiz_questions' }),
    countDocs(env, { collection: 'in_app_notifications' }),
  ]);
  const demoItems: { id: string; type: string; title: string; reason: string }[] = [];
  const dv = vacs.filter(isDemoVacancy);
  dv.forEach((v) => demoItems.push({ id: v.id, type: 'vacancy', title: String(v.title ?? ''), reason: 'Flagged as test or demo vacancy' }));
  const da = alerts.filter(isDemoAlert);
  da.forEach((a) => demoItems.push({ id: a.id, type: 'announcement', title: String(a.title ?? ''), reason: 'Test administrative notification' }));
  const dq = qs.filter(isDemoQuestion);
  dq.forEach((q) => demoItems.push({ id: q.id, type: 'question', title: String(q.question ?? '').substring(0, 60), reason: 'Mock test verification question' }));
  const dn = notifs.filter(isDemoNotification);
  dn.forEach((n) => demoItems.push({ id: n.id, type: 'notification', title: String(n.title ?? ''), reason: 'Sample in-app notification' }));
  return {
    totalVacancies: tv,
    demoVacanciesCount: dv.length,
    verifiedVacanciesCount: Math.max(0, tv - dv.length),
    totalAnnouncements: ta,
    demoAnnouncementsCount: da.length,
    totalQuestions: tq,
    demoQuestionsCount: dq.length,
    totalNotifications: tn,
    demoNotificationsCount: dn.length,
    demoItems,
    scanLimitPerCollection: CAP,
  };
}

/** Delete demo vacancies / alerts / questions found in the capped scan. */
export async function cleanDemo(env: Env) {
  const [vacs, alerts, qs] = await Promise.all([
    runQuery(env, { collection: 'vacancies', limit: CAP }),
    runQuery(env, { collection: 'admin_alerts', limit: CAP }),
    runQuery(env, { collection: 'quiz_questions', limit: CAP }),
  ]);
  const v = vacs.filter((x) => x.isDemo || x.isSample || lc(x.title).includes('demo') || lc(x.organization).includes('demo org'));
  const a = alerts.filter((x) => x.isDemo || lc(x.title).includes('demo') || lc(x.title).includes('test'));
  const q = qs.filter((x) => x.isDemo || lc(x.question).includes('test question'));
  await batchWrite(env, [
    ...v.map((x) => wDelete(env, `vacancies/${x.id}`)),
    ...a.map((x) => wDelete(env, `admin_alerts/${x.id}`)),
    ...q.map((x) => wDelete(env, `quiz_questions/${x.id}`)),
  ]);
  return { removedVacancies: v.length, removedAlerts: a.length, removedQuestions: q.length };
}

export const BACKUP_COLLECTIONS: [string, string][] = [
  ['vacancies', 'vacancies'],
  ['quizCategories', 'quiz_categories'],
  ['examProfiles', 'exam_profiles'],
  ['questionSources', 'question_sources'],
  ['quizSets', 'quiz_sets'],
  ['quizQuestions', 'quiz_questions'],
  ['syllabusPosts', 'syllabus_posts'],
  ['adminAlerts', 'admin_alerts'],
  ['teamMembers', 'admin_team'],
  ['extractedVacancies', 'extracted_notices'],
];
export const BACKUP_LIMIT = 500;
