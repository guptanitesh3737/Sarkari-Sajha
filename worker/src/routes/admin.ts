import type { App } from '../env';
import { requireAdmin, requireSuperAdmin } from '../lib/auth';
import { revokeRefreshTokens, setCustomClaims } from '../lib/admin-auth';
import { batchWrite, countDocs, deleteDoc, getDoc, runQuery, setDoc, updateDoc, wDelete, type Doc } from '../lib/firestore';
import { cached } from '../lib/cache';
import { emailConfigured, emailSenderLabel } from '../lib/email';
import { buildOverview, parseRangeDays, recentDailyDocs } from '../lib/admin-ops-analytics';
import { BACKUP_COLLECTIONS, BACKUP_LIMIT } from '../lib/admin-ops-maintenance';
import { lookupAuthUser } from '../lib/admin-ops-users';

const rid = (p: string) => `${p}_${Date.now()}_${crypto.randomUUID().slice(0, 4)}`;
const body = async (c: { req: { json: () => Promise<any> } }): Promise<Record<string, any>> => {
  const b = await c.req.json().catch(() => ({}));
  return b && typeof b === 'object' ? b : {};
};
const str = (v: unknown, max = 2000) => String(v ?? '').slice(0, max);
const ROLES = ['super_admin', 'admin', 'editor', 'candidate'];

// Routes ported from the former Express server (see worker/src/routes/index.ts).
export function registerAdmin(api: App, _root: App) {
  api.use('/admin/*', requireAdmin);

  // Live status of the services the site depends on (Settings tab).
  api.get('/admin/system-status', async (c) => {
    const env = c.env;
    const t0 = Date.now();
    const firestore = await countDocs(env, { collection: 'vacancies' })
      .then((n) => ({ ok: true, detail: `${n} vacancies, ${Date.now() - t0} ms` }))
      .catch((e) => ({ ok: false, detail: String((e as Error).message || e).slice(0, 160) }));
    let kv = { ok: false, detail: 'CACHE binding missing' };
    if (env.CACHE) {
      try { await env.CACHE.get('status:probe'); kv = { ok: true, detail: 'API cache (60 s)' }; }
      catch (e) { kv = { ok: false, detail: String(e).slice(0, 160) }; }
    }
    let r2 = { ok: false, detail: 'AVATARS binding missing' };
    if (env.AVATARS) {
      try { await env.AVATARS.head('avatars/__probe__.webp'); r2 = { ok: true, detail: 'Profile photos bucket' }; }
      catch (e) { r2 = { ok: false, detail: String(e).slice(0, 160) }; }
    }
    const secret = (v?: string) => !!(v && v.trim());
    return c.json({
      checkedAt: new Date().toISOString(),
      projectId: env.FIREBASE_PROJECT_ID,
      services: {
        firestore,
        kv,
        r2,
        serviceAccount: { ok: secret(env.FIREBASE_SERVICE_ACCOUNT), detail: secret(env.FIREBASE_SERVICE_ACCOUNT) ? 'Set' : 'Not set' },
        email: { ok: emailConfigured(env), detail: emailConfigured(env) ? emailSenderLabel(env) : 'ZEPTOMAIL_TOKEN not set: sign-in codes cannot be emailed' },
        turnstile: { ok: secret(env.TURNSTILE_SECRET), detail: secret(env.TURNSTILE_SECRET) ? 'Bot check on' : 'TURNSTILE_SECRET not set' },
        gemini: { ok: secret(env.GEMINI_API_KEY), detail: secret(env.GEMINI_API_KEY) ? `Quiz explanations, ${env.AI_DAILY_LIMIT || 50}/user/day` : 'GEMINI_API_KEY not set: quiz "Explain" uses a fallback' },
      },
    });
  });

  // Most recent docs of a log-style collection, newest first.
  const recent = (env: any, collection: string, field: string, limit: number) =>
    runQuery(env, { collection, orderBy: [[field, 'desc']], limit });

  const logActivity = async (env: any, actor: { uid: string; email: string }, e: Record<string, any>) => {
    const log = {
      id: `act_${crypto.randomUUID()}`,
      adminUid: actor.uid,
      adminName: actor.email || 'Administrator',
      adminEmail: actor.email,
      category: 'SETTINGS_CHANGE',
      details: '',
      severity: 'info',
      timestamp: new Date().toISOString(),
      ...e,
    };
    await setDoc(env, `admin_activity/${log.id}`, log);
    return log;
  };

  // ------------------------------------------------------------ team
  api.get('/admin/team', async (c) => {
    const list = await runQuery(c.env, { collection: 'admin_team', limit: 200 });
    return c.json(list);
  });

  api.post('/admin/team', async (c) => {
    const { name, email, role, assignedCategories } = await body(c);
    if (!email || !name) return c.json({ error: 'Name and email are required to invite an admin team member.' }, 400);
    const mail = str(email, 200).trim();
    const existing = (await runQuery(c.env, { collection: 'admin_team', where: [['email', '==', mail]], limit: 1 }))[0]
      ?? (await runQuery(c.env, { collection: 'admin_team', where: [['email', '==', mail.toLowerCase()]], limit: 1 }))[0];
    if (existing) {
      const patch = { name: str(name, 200), role: role || existing.role, assignedCategories: assignedCategories || existing.assignedCategories };
      await updateDoc(c.env, `admin_team/${existing.id}`, patch);
      return c.json({ ...existing, ...patch });
    }
    const member = {
      id: `team_${Date.now()}`,
      name: str(name, 200),
      email: mail,
      role: role || 'content_creator',
      assignedCategories: assignedCategories || ['General Knowledge'],
      status: 'active',
      addedAt: new Date().toISOString().split('T')[0],
      lastActive: 'Invited',
    };
    await setDoc(c.env, `admin_team/${member.id}`, member);
    return c.json(member, 201);
  });

  api.delete('/admin/team/:id', async (c) => {
    await deleteDoc(c.env, `admin_team/${c.req.param('id')}`).catch(() => {});
    return c.json({ success: true, message: 'Team member role revoked.' });
  });

  // ------------------------------------------------------------ analytics
  api.get('/admin/analytics/overview', async (c) => {
    const days = parseRangeDays(c.req.query('range'));
    return c.json(await cached(c.env, `admin:analytics:${days}`, 60, () => buildOverview(c.env, days)));
  });

  // ------------------------------------------------------------ activity logs
  api.get('/admin/activity-logs', async (c) => {
    const { category, severity, q } = c.req.query();
    let list = await recent(c.env, 'admin_activity', 'timestamp', 300);
    if (category && category !== 'ALL') list = list.filter((l) => l.category === category);
    if (severity && severity !== 'ALL') list = list.filter((l) => l.severity === severity);
    if (q && q.trim()) {
      const lower = q.toLowerCase();
      const has = (v: any) => String(v ?? '').toLowerCase().includes(lower);
      list = list.filter((l) => has(l.action) || has(l.details) || has(l.adminName) || has(l.targetName));
    }
    return c.json(list);
  });

  api.post('/admin/activity-logs', async (c) => {
    const b = await body(c);
    const u = c.var.user!;
    const log = await logActivity(c.env, u, {
      category: b.category || 'SETTINGS_CHANGE',
      action: b.action || 'ADMIN_ACTION',
      details: str(b.details),
      targetId: b.targetId,
      targetName: b.targetName,
      severity: b.severity || 'info',
      diff: b.diff,
    });
    return c.json(log, 201);
  });

  api.delete('/admin/activity-logs/clear', async (c) => {
    if (c.var.user!.role !== 'super_admin') return c.json({ error: 'Only a super administrator can clear audit logs.' }, 403);
    for (let i = 0; i < 4; i++) {
      const batch = await runQuery(c.env, { collection: 'admin_activity', limit: 500 });
      if (!batch.length) break;
      await batchWrite(c.env, batch.map((d) => wDelete(c.env, `admin_activity/${d.id}`)));
      if (batch.length < 500) break;
    }
    return c.json({ success: true, message: 'Admin audit logs cleared.' });
  });

  // ------------------------------------------------------------ maintenance
  api.get('/admin/maintenance/export-backup', async (c) => {
    const rows = await Promise.all(BACKUP_COLLECTIONS.map(([, col]) => runQuery(c.env, { collection: col, limit: BACKUP_LIMIT })));
    const collections: Record<string, Doc[]> = {};
    BACKUP_COLLECTIONS.forEach(([key], i) => { collections[key] = rows[i]; });
    const snapshot = {
      timestamp: new Date().toISOString(),
      environment: 'production',
      platform: 'SarkariSajha Unified System',
      targetDomain: 'https://sarkari-sajha.com',
      androidPackage: 'com.sarkarisajha.app',
      firebaseProjectId: c.env.FIREBASE_PROJECT_ID,
      exportMetadata: {
        totalVacancies: collections.vacancies.length,
        totalQuizQuestions: collections.quizQuestions.length,
        totalQuizSets: collections.quizSets.length,
        totalExamProfiles: collections.examProfiles.length,
        totalSyllabusPosts: collections.syllabusPosts.length,
        totalAdminAlerts: collections.adminAlerts.length,
        perCollectionLimit: BACKUP_LIMIT,
        version: 'v1.0.0-RC',
      },
      collections,
    };
    await logActivity(c.env, c.var.user!, {
      action: 'DATA_EXPORT',
      resource: 'production_backup',
      details: `Generated and downloaded production JSON snapshot (${collections.vacancies.length} vacancies, ${collections.quizQuestions.length} questions).`,
    }).catch(() => {});
    c.header('Content-Disposition', `attachment; filename=sarkarisajha-prod-backup-${new Date().toISOString().split('T')[0]}.json`);
    return c.json(snapshot);
  });

  // ------------------------------------------------------------ errors
  api.get('/admin/errors', async (c) => {
    const { source, resolved } = c.req.query();
    let list = await recent(c.env, 'client_telemetry_errors', 'timestamp', 200);
    if (source && source !== 'ALL') list = list.filter((e) => e.source === source);
    if (resolved !== undefined && resolved !== 'ALL') list = list.filter((e) => Boolean(e.resolved) === (resolved === 'true'));
    const [totalCount, unresolvedCount] = await Promise.all([
      countDocs(c.env, { collection: 'client_telemetry_errors' }),
      countDocs(c.env, { collection: 'client_telemetry_errors', where: [['resolved', '==', false]] }),
    ]);
    return c.json({ errors: list, totalCount, unresolvedCount });
  });

  api.patch('/admin/errors/:id', async (c) => {
    const path = `client_telemetry_errors/${c.req.param('id')}`;
    const item = await getDoc(c.env, path);
    if (!item) return c.json({ error: 'Error log not found' }, 404);
    const { resolved } = await body(c);
    const patch = { resolved: resolved !== undefined ? Boolean(resolved) : true };
    await updateDoc(c.env, path, patch);
    return c.json({ success: true, error: { ...item, ...patch } });
  });

  // ------------------------------------------------------------ beta feedback
  api.get('/admin/beta/feedback', async (c) => {
    const { type, status } = c.req.query();
    let list = await recent(c.env, 'beta_feedbacks', 'createdAt', 300);
    if (type && type !== 'ALL') list = list.filter((f) => f.type === type);
    if (status && status !== 'ALL') list = list.filter((f) => f.status === status);
    const [totalCount, newCount] = await Promise.all([
      countDocs(c.env, { collection: 'beta_feedbacks' }),
      countDocs(c.env, { collection: 'beta_feedbacks', where: [['status', '==', 'new']] }),
    ]);
    return c.json({ feedback: list, totalCount, newCount });
  });

  api.patch('/admin/beta/feedback/:id', async (c) => {
    const path = `beta_feedbacks/${c.req.param('id')}`;
    const item = await getDoc(c.env, path);
    if (!item) return c.json({ error: 'Feedback item not found' }, 404);
    const { status, adminNotes } = await body(c);
    const patch: Record<string, any> = {};
    if (status) patch.status = str(status, 40);
    if (adminNotes !== undefined) patch.adminNotes = str(adminNotes);
    if (status === 'resolved') patch.resolvedAt = new Date().toISOString();
    if (Object.keys(patch).length) await updateDoc(c.env, path, patch);
    return c.json({ success: true, feedback: { ...item, ...patch } });
  });

  // ------------------------------------------------------------ vacancy reports
  api.get('/admin/vacancy-reports', async (c) => {
    const { status, reportType } = c.req.query();
    let list = await recent(c.env, 'vacancy_reports', 'reportedAt', 300);
    if (status && status !== 'ALL') list = list.filter((r) => r.status === status);
    if (reportType && reportType !== 'ALL') list = list.filter((r) => r.reportType === reportType);
    const [totalCount, pendingCount] = await Promise.all([
      countDocs(c.env, { collection: 'vacancy_reports' }),
      countDocs(c.env, { collection: 'vacancy_reports', where: [['status', '==', 'pending']] }),
    ]);
    return c.json({ reports: list, totalCount, pendingCount });
  });

  api.patch('/admin/vacancy-reports/:id', async (c) => {
    const path = `vacancy_reports/${c.req.param('id')}`;
    const report = await getDoc(c.env, path);
    if (!report) return c.json({ error: 'Vacancy report not found' }, 404);
    const { status, resolutionNotes } = await body(c);
    const patch: Record<string, any> = {};
    if (status) patch.status = str(status, 40);
    if (resolutionNotes !== undefined) patch.resolutionNotes = str(resolutionNotes);
    if (status === 'resolved' || status === 'rejected') patch.resolvedAt = new Date().toISOString();
    if (Object.keys(patch).length) await updateDoc(c.env, path, patch);
    return c.json({ success: true, report: { ...report, ...patch } });
  });

  // ------------------------------------------------------------ ai feedback / survey
  api.get('/admin/beta/survey', async (c) => {
    const [submissions, totalSubmissions] = await Promise.all([
      recent(c.env, 'candidate_surveys', 'submittedAt', 200),
      countDocs(c.env, { collection: 'candidate_surveys' }),
    ]);
    return c.json({ submissions, totalSubmissions });
  });

  api.get('/admin/beta-observability', async (c) => {
    const env = c.env;
    const DAY = 86_400_000;
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const [users, a24, a7, quizTotal, quizPassed, feedbackCount, openReports, surveys, errTotal, daily, aiDocs, recentQuiz, profiles] = await Promise.all([
      countDocs(env, { collection: 'users' }),
      countDocs(env, { collection: 'users', where: [['lastActiveAt', '>=', since(DAY)]] }),
      countDocs(env, { collection: 'users', where: [['lastActiveAt', '>=', since(7 * DAY)]] }),
      countDocs(env, { collection: 'quiz_attempts' }),
      countDocs(env, { collection: 'quiz_attempts', where: [['passed', '==', true]] }),
      countDocs(env, { collection: 'beta_feedbacks' }),
      countDocs(env, { collection: 'vacancy_reports', where: [['status', '==', 'pending']] }),
      countDocs(env, { collection: 'candidate_surveys' }),
      countDocs(env, { collection: 'client_telemetry_errors' }),
      recentDailyDocs(env, 30),
      runQuery(env, { collection: 'ai_usage', limit: 200 }),
      runQuery(env, { collection: 'quiz_attempts', orderBy: [['attemptedAt', 'desc']], limit: 100 }),
      countDocs(env, { collection: 'users', where: [['profileCompleted', '==', true]] }),
    ]);
    const n = (v: any) => (typeof v === 'number' ? v : 0);
    const sum = (k: string) => daily.reduce((a, d) => a + n(d[k]), 0);
    const avg = recentQuiz.length ? Math.round((recentQuiz.reduce((a, q) => a + n(q.percentage), 0) / recentQuiz.length) * 10) / 10 : 0;
    // Request-latency counters are per-isolate in-memory on the old server; not tracked on Workers.
    return c.json({
      totalVisitors: sum('views'),
      totalRegistrations: users,
      activeUsers24h: a24,
      activeUsers7d: a7,
      profileCompletions: profiles,
      vacancyViews: sum('views'),
      vacancySaves: sum('saves'),
      officialLinkClicks: sum('applyClicks'),
      quizStarts: quizTotal,
      quizCompletions: quizTotal,
      avgQuizScore: avg,
      aiQueriesCount: aiDocs.reduce((a, d) => a + n(d.count), 0),
      aiTokensConsumed: 0,
      aiAvgLatencyMs: 0,
      apiAvgLatencyMs: 0,
      errorRatePercent: 0,
      totalErrorCount: errTotal,
      feedbackCount,
      openVacancyReportsCount: openReports,
      surveySubmissionsCount: surveys,
      quizPassCount: quizPassed,
    });
  });

  // ------------------------------------------------------------ user role / status (Phase 2)
  const targetUid = (c: any) => String(c.req.param('uid') || '').trim();
  const validUid = (u: string) => /^[A-Za-z0-9_-]{1,128}$/.test(u);

  api.post('/admin/users/:uid/role', requireSuperAdmin, async (c) => {
    const uid = targetUid(c);
    const actor = c.var.user!;
    const { role } = await body(c);
    if (!validUid(uid)) return c.json({ error: 'Invalid user id.' }, 400);
    if (!ROLES.includes(role)) return c.json({ error: `Role must be one of: ${ROLES.join(', ')}.` }, 400);
    if (uid === actor.uid && role !== actor.role) return c.json({ error: 'You cannot change your own role.' }, 400);
    const acct = await lookupAuthUser(c.env, uid);
    if (!acct) return c.json({ error: 'User not found.' }, 404);
    const before = acct.role || (await getDoc(c.env, `users/${uid}`))?.role || 'candidate';
    await setCustomClaims(c.env, uid, role === 'candidate' ? {} : { role });
    const now = new Date().toISOString();
    await setDoc(c.env, `users/${uid}`, { role, roleUpdatedAt: now, roleUpdatedBy: actor.uid, updatedAt: now }, { merge: true });
    await revokeRefreshTokens(c.env, uid);
    await logActivity(c.env, actor, {
      category: 'USER_ROLE_CHANGE',
      action: 'UPDATE_USER_ROLE',
      details: `Changed role of ${acct.email || uid} from ${before} to ${role}`,
      targetId: uid,
      targetName: acct.email || '',
      severity: 'warning',
      diff: { before: { role: before }, after: { role } },
    });
    return c.json({ success: true, user: { uid, role } });
  });

  api.post('/admin/users/:uid/status', async (c) => {
    const uid = targetUid(c);
    const actor = c.var.user!;
    if (actor.role !== 'super_admin' && actor.role !== 'admin') return c.json({ error: 'Full administrator access required.' }, 403);
    const { status, reason } = await body(c);
    if (!validUid(uid)) return c.json({ error: 'Invalid user id.' }, 400);
    if (status !== 'active' && status !== 'suspended') return c.json({ error: "Status must be 'active' or 'suspended'." }, 400);
    if (uid === actor.uid && status === 'suspended') return c.json({ error: 'You cannot suspend your own account.' }, 400);
    const acct = await lookupAuthUser(c.env, uid);
    if (!acct) return c.json({ error: 'User not found.' }, 404);
    const profile = await getDoc(c.env, `users/${uid}`);
    const targetRole = acct.role || profile?.role || 'candidate';
    if (targetRole === 'super_admin' && actor.role !== 'super_admin')
      return c.json({ error: 'Only a super administrator can change the status of a super administrator.' }, 403);
    const now = new Date().toISOString();
    if (status === 'suspended') {
      const why = str(reason, 500).trim() || 'Violation of platform usage policy or administrative hold.';
      await setDoc(c.env, `users/${uid}`, { status: 'suspended', suspensionReason: why, suspendedAt: now, suspendedBy: actor.uid, updatedAt: now }, { merge: true });
      await revokeRefreshTokens(c.env, uid);
      await logActivity(c.env, actor, {
        category: 'USER_SUSPEND', action: 'USER_SUSPENDED', details: `Account suspended. Reason: ${why}`,
        targetId: uid, targetName: acct.email || '', severity: 'warning',
      });
    } else {
      await setDoc(c.env, `users/${uid}`, { status: 'active', suspensionReason: null, reactivatedAt: now, reactivatedBy: actor.uid, updatedAt: now }, { merge: true });
      await logActivity(c.env, actor, {
        category: 'USER_REACTIVATE', action: 'USER_REACTIVATED', details: 'Suspended account restored to active standing.',
        targetId: uid, targetName: acct.email || '',
      });
    }
    return c.json({ success: true, user: { uid, status } });
  });
}
