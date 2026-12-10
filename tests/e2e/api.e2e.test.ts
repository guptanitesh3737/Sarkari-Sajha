/**
 * End-to-end API suite. Runs against ANY base URL (Express today, Cloudflare Worker later).
 * See README.md for how to run it.
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { api, cleanupAll, createUser, createUserSession, refreshToken, trackDoc, BASE_URL, MODE, type TestUser } from './helpers.ts';
import { base32Decode, hotp } from '../../worker/src/lib/totp.ts';

/** Current 6-digit authenticator code for a base32 secret (offset in 30 s steps). */
const totpNow = (secretB32: string, offset = 0) => hotp(base32Decode(secretB32), Math.floor(Date.now() / 30000) + offset);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Enrol an admin in 2-step verification and refresh their token so the session pass is on it. */
async function passAdminMfa(u: TestUser): Promise<{ secret: string; backupCodes: string[] }> {
  trackDoc('admin_mfa', u.uid);
  const setup = await api('POST', '/api/auth/admin-mfa/setup', { token: u.token, body: {} });
  assert.equal(setup.status, 200, setup.text);
  const en = await api('POST', '/api/auth/admin-mfa/enable', { token: u.token, body: { code: await totpNow(setup.json.secret) } });
  assert.equal(en.status, 200, en.text);
  await refreshToken(u);
  return { secret: setup.json.secret, backupCodes: en.json.backupCodes };
}

const tag = () => randomBytes(4).toString('hex');
const arr = (x: any): any[] => (Array.isArray(x) ? x : Array.isArray(x?.data) ? x.data : []);

let A: TestUser;
let B: TestUser;
let ADMIN: TestUser;

// things the admin tests create, removed in `after` even if a test failed halfway
const cleanup = { vacancies: [] as string[], questions: [] as string[], team: [] as string[], alerts: [] as string[], categories: [] as string[] };

before(async () => {
  console.log(`[e2e] base=${BASE_URL} mode=${MODE}`);
  [A, B, ADMIN] = await Promise.all([createUser(null), createUser(null), createUser('admin')]);
  await passAdminMfa(ADMIN);
});

after(async () => {
  try {
    for (const id of cleanup.vacancies) await api('DELETE', `/api/vacancies/${id}`, { token: ADMIN?.token });
    for (const id of cleanup.questions) await api('DELETE', `/api/quiz-bank/${id}`, { token: ADMIN?.token });
    for (const id of cleanup.team) await api('DELETE', `/api/admin/team/${id}`, { token: ADMIN?.token });
    for (const id of cleanup.alerts) await api('DELETE', `/api/admin-alerts/${id}`, { token: ADMIN?.token });
  } finally {
    await cleanupAll();
  }
});

// ===================================================================== PUBLIC
describe('public routes', () => {
  let vacancyList: any[] = [];
  let quizList: any[] = [];

  it('GET /api/health', async () => {
    const r = await api('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'ok');
    assert.ok(r.json.time);
  });

  it('GET /api/vacancies (paginated) returns data + facets', async () => {
    const r = await api('GET', '/api/vacancies?limit=5');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json.data));
    assert.ok(r.json.data.length <= 5);
    assert.equal(typeof r.json.total, 'number');
    assert.equal(r.json.limit, 5);
    assert.ok(r.json.facets && Array.isArray(r.json.facets.districts));
    for (const v of r.json.data) assert.ok(['published', 'closing_soon', 'expired'].includes(v.status), `non-public status ${v.status}`);
  });

  it('GET /api/vacancies?flat=true returns a plain array', async () => {
    const r = await api('GET', '/api/vacancies?flat=true');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json));
    vacancyList = r.json;
    assert.ok(vacancyList.length > 0, 'expected seeded vacancies');
  });

  it('GET /api/vacancies search filters results', async () => {
    const word = String(vacancyList[0].title).split(/\s+/)[0];
    const r = await api('GET', `/api/vacancies?flat=true&search=${encodeURIComponent(word)}`);
    assert.equal(r.status, 200);
    assert.ok(r.json.length >= 1);
    assert.ok(r.json.length <= vacancyList.length);
  });

  it('GET /api/vacancies/:id and by slug', async () => {
    const v = vacancyList[0];
    const byId = await api('GET', `/api/vacancies/${v.id}`);
    assert.equal(byId.status, 200);
    assert.equal(byId.json.id, v.id);
    assert.equal(typeof byId.json.viewsCount, 'number');
    if (v.slug) {
      const bySlug = await api('GET', `/api/vacancies/${encodeURIComponent(v.slug)}`);
      assert.equal(bySlug.status, 200);
      assert.equal(bySlug.json.id, v.id);
    }
  });

  it('GET /api/vacancies/:unknown is 404', async () => {
    const r = await api('GET', `/api/vacancies/nope_${tag()}`);
    assert.equal(r.status, 404);
  });

  it('POST /api/vacancies/:id/view and /save increment counters', async () => {
    const id = vacancyList[0].id;
    const v1 = await api('POST', `/api/vacancies/${id}/view`);
    assert.equal(v1.status, 200);
    assert.equal(v1.json.success, true);
    const v2 = await api('POST', `/api/vacancies/${id}/view`);
    assert.equal(v2.json.viewsCount, v1.json.viewsCount + 1);
    const s1 = await api('POST', `/api/vacancies/${id}/save`);
    assert.equal(s1.status, 200);
    const s2 = await api('POST', `/api/vacancies/${id}/save`);
    assert.equal(s2.json.savesCount, s1.json.savesCount + 1);
  });

  it('analytics trackers are open and respond success', async () => {
    const id = vacancyList[0].id;
    assert.equal((await api('POST', '/api/analytics/track-view', { body: { vacancyId: id } })).json.success, true);
    assert.equal((await api('POST', '/api/analytics/track-save', { body: { vacancyId: id } })).json.success, true);
    assert.equal((await api('POST', '/api/analytics/track-apply-click', { body: { vacancyId: id, applyUrl: 'https://example.com/e2e' } })).json.success, true);
    assert.equal((await api('POST', '/api/analytics/track-search', { body: { query: `e2e-${tag()}`, resultFound: false } })).json.success, true);
  });

  it('GET /api/quiz-categories', async () => {
    const r = await api('GET', '/api/quiz-categories');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length > 0);
    assert.ok(r.json[0].name);
    assert.equal(typeof r.json[0].questionCount, 'number');
  });

  it('GET /api/exam-profiles', async () => {
    const r = await api('GET', '/api/exam-profiles');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length > 0);
    assert.ok(r.json[0].id);
  });

  it('GET /api/quizzes lists quiz sets', async () => {
    const r = await api('GET', '/api/quizzes');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length > 0);
    quizList = r.json;
    assert.ok(quizList[0].id && quizList[0].title);
  });

  it('GET /api/quizzes/daily returns a set with questions', async () => {
    const r = await api('GET', '/api/quizzes/daily');
    assert.equal(r.status, 200);
    assert.ok(r.json.quizSet?.id);
    assert.ok(Array.isArray(r.json.questions));
  });

  it('GET /api/quizzes/:id and 404 for unknown', async () => {
    const withQs = quizList.find(q => q.totalQuestions > 0) || quizList[0];
    const r = await api('GET', `/api/quizzes/${withQs.id}`);
    assert.equal(r.status, 200);
    assert.equal(r.json.quizSet.id, withQs.id);
    assert.ok(Array.isArray(r.json.questions));
    assert.equal((await api('GET', `/api/quizzes/missing_${tag()}`)).status, 404);
  });

  it('GET /api/quizzes/enhanced-leaderboard and /:id/leaderboard are public arrays', async () => {
    const e = await api('GET', '/api/quizzes/enhanced-leaderboard');
    assert.equal(e.status, 200);
    assert.ok(Array.isArray(e.json));
    const l = await api('GET', '/api/quizzes/all/leaderboard');
    assert.equal(l.status, 200);
    assert.ok(Array.isArray(l.json));
  });

  it('GET /api/syllabus and /api/syllabus/:id', async () => {
    const r = await api('GET', '/api/syllabus');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length > 0);
    const one = await api('GET', `/api/syllabus/${r.json[0].id}`);
    assert.equal(one.status, 200);
    assert.equal(one.json.id, r.json[0].id);
    assert.equal((await api('GET', `/api/syllabus/missing_${tag()}`)).status, 404);
  });

  it('GET /api/subjective-questions', async () => {
    const r = await api('GET', '/api/subjective-questions');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length > 0);
    assert.ok(r.json[0].id);
  });

  it('GET /api/admin-alerts is public', async () => {
    const a = await api('GET', '/api/admin-alerts');
    assert.equal(a.status, 200);
    assert.ok(Array.isArray(a.json));
  });

  it('GET /sitemap.xml is XML and lists vacancies', async () => {
    const r = await api('GET', '/sitemap.xml');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /xml/);
    assert.match(r.text, /<urlset/);
    assert.match(r.text, /<loc>/);
  });

  it('GET /robots.txt', async () => {
    const r = await api('GET', '/robots.txt');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/plain/);
    assert.match(r.text, /User-agent/i);
    assert.doesNotMatch(r.text, /admin/i, 'the admin panel path is secret: never listed');
  });

  it('GET /api/profile as guest returns a default profile', async () => {
    const r = await api('GET', '/api/profile');
    assert.equal(r.status, 200);
    assert.ok(r.json && typeof r.json === 'object');
  });

  it('anonymous vacancy report stores null identity', async () => {
    const id = vacancyList[0].id;
    const r = await api('POST', `/api/vacancies/${id}/report`, { body: { reportType: 'incorrect_info', description: `anon e2e ${tag()}`, userId: 'spoofed', userEmail: 'spoof@example.com' } });
    assert.equal(r.status, 201);
    assert.equal(r.json.success, true);
    assert.equal(r.json.report.userId, null);
    assert.equal(r.json.report.userEmail, null);
    assert.equal(r.json.report.vacancyId, id);
  });

  it('vacancy report validates required fields', async () => {
    const r = await api('POST', `/api/vacancies/${vacancyList[0].id}/report`, { body: {} });
    assert.equal(r.status, 400);
  });

  it('anonymous beta feedback stores null identity', async () => {
    const r = await api('POST', '/api/beta/feedback', { body: { title: `e2e ${tag()}`, description: 'anon feedback', userId: 'spoofed', userEmail: 'spoof@example.com', userName: 'Spoof' } });
    assert.equal(r.status, 201);
    assert.equal(r.json.success, true);
    assert.equal(r.json.feedback.userId, null);
    assert.equal(r.json.feedback.userEmail, null);
    assert.equal(r.json.feedback.userName, null);
    assert.equal((await api('POST', '/api/beta/feedback', { body: { title: 'x' } })).status, 400);
  });

  it('anonymous client error log + ai feedback', async () => {
    const r = await api('POST', '/api/errors/log', { body: { source: 'frontend', message: `e2e error ${tag()}` } });
    assert.equal(r.status, 201);
    assert.ok(r.json.id);
    const f = await api('POST', '/api/ai-assistant/feedback', { body: { rating: 'helpful', userQuery: 'e2e' } });
    assert.equal(f.status, 201);
    assert.equal(f.json.feedback.userId, null);
    assert.equal((await api('POST', '/api/ai-assistant/feedback', { body: {} })).status, 400);
  });
});

// ===================================================================== SECURITY
describe('security', () => {
  const protectedRoutes: [string, string][] = [
    ['PUT', '/api/profile'],
    ['GET', '/api/applications'],
    ['POST', '/api/applications'],
    ['GET', '/api/user/job-alerts/preferences'],
    ['POST', '/api/user/job-alerts/preferences'],
    ['POST', '/api/quizzes/submit'],
    ['POST', '/api/ai-assistant/chat'],
    ['POST', '/api/quizzes/ai-explain'],
    ['POST', '/api/match'],
    ['POST', '/api/parse-resume'],
    ['POST', '/api/subjective-evaluations/evaluate'],
    ['POST', '/api/ai/personalized-practice'],
    ['GET', '/api/notifications/in-app'],
    ['POST', '/api/notifications/in-app/mark-all-read'],
    ['GET', '/api/notifications/deadline-radar'],
    ['POST', '/api/notifications/scan-alerts'],
    ['GET', '/api/user/subscription'],
    ['GET', '/api/notifications']
  ];
  for (const [m, p] of protectedRoutes) {
    it(`${m} ${p} -> 401 without a token`, async () => {
      const r = await api(m, p, { body: m === 'GET' ? undefined : {} });
      assert.equal(r.status, 401);
    });
  }

  it('garbage bearer token -> 401', async () => {
    assert.equal((await api('GET', '/api/applications', { token: 'not.a.token' })).status, 401);
  });

  const adminRoutes: [string, string][] = [
    ['GET', '/api/admin/team'],
    ['GET', '/api/admin/activity-logs'],
    ['GET', '/api/admin/analytics/overview'],
    ['GET', '/api/admin/notifications/in-app'],
    ['GET', '/api/admin/errors'],
    ['GET', '/api/admin/beta/feedback'],
    ['POST', '/api/admin/notifications/broadcast'],
    ['POST', '/api/vacancies'],
    ['GET', '/api/quiz-bank'],
    ['POST', '/api/quiz-bank'],
    ['POST', '/api/quiz-categories'],
    ['GET', '/api/question-sources'],
    ['POST', '/api/admin-alerts']
  ];
  for (const [m, p] of adminRoutes) {
    it(`${m} ${p} -> 401 anon, 403 normal user`, async () => {
      const body = m === 'GET' ? undefined : {};
      assert.equal((await api(m, p, { body })).status, 401, 'anon');
      assert.equal((await api(m, p, { token: A.token, body })).status, 403, 'normal user');
    });
  }

  it('PUT/PATCH/DELETE vacancy admin mutations are 403 for a normal user', async () => {
    assert.equal((await api('PUT', '/api/vacancies/x', { token: A.token, body: {} })).status, 403);
    assert.equal((await api('PATCH', '/api/vacancies/x/status', { token: A.token, body: { status: 'published' } })).status, 403);
    assert.equal((await api('DELETE', '/api/vacancies/x', { token: A.token })).status, 403);
  });

  it('client-supplied admin headers are not trusted', async () => {
    const r = await api('GET', '/api/admin/team', { token: A.token, headers: { 'x-admin-role': 'super_admin', 'x-user-email': 'vlamdirp97@gmail.com' } });
    assert.equal(r.status, 403);
  });

  it('includeUnpublished is ignored for anon + normal user, honoured for admin', async () => {
    const t = `E2E Draft ${tag()}`;
    const created = await api('POST', '/api/vacancies', { token: ADMIN.token, body: { title: t, organization: 'E2E Org', status: 'draft' } });
    assert.equal(created.status, 201);
    const id = created.json.id;
    cleanup.vacancies.push(id);

    const has = (r: any) => arr(r.json).some((v: any) => v.id === id);
    const q = '/api/vacancies?flat=true&includeUnpublished=true';
    assert.equal(has(await api('GET', q)), false, 'anon must not see draft');
    assert.equal(has(await api('GET', q, { token: A.token })), false, 'user must not see draft');
    assert.equal(has(await api('GET', q, { token: ADMIN.token })), true, 'admin must see draft');

    assert.equal((await api('GET', `/api/vacancies/${id}?includeUnpublished=true`)).status, 403);
    assert.equal((await api('GET', `/api/vacancies/${id}?includeUnpublished=true`, { token: A.token })).status, 403);
    const adminGet = await api('GET', `/api/vacancies/${id}?includeUnpublished=true`, { token: ADMIN.token });
    assert.equal(adminGet.status, 200);
    assert.equal(adminGet.json.id, id);
  });

  it('subscription upgrade is 403 (anon and user)', async () => {
    assert.equal((await api('POST', '/api/user/subscription/upgrade', { body: { tier: 'pro' } })).status, 403);
    assert.equal((await api('POST', '/api/user/subscription/upgrade', { token: A.token, body: { tier: 'pro' } })).status, 403);
    const sub = await api('GET', '/api/user/subscription', { token: A.token });
    assert.equal(sub.status, 200);
    assert.equal(sub.json.tier, 'free');
  });

  it('only a super_admin can clear audit logs (plain admin gets 403)', async () => {
    assert.equal((await api('DELETE', '/api/admin/activity-logs/clear', { token: ADMIN.token })).status, 403);
  });
});

// ===================================================================== USER FLOWS
describe('user flows', () => {
  let vacancyId = '';
  let quizSet: any;
  let quizQuestions: any[] = [];

  before(async () => {
    const v = await api('GET', '/api/vacancies?flat=true');
    vacancyId = v.json[0].id;
    // Seeds can all be expired depending on today's date; create an open, published vacancy so the alert scanner has something to match.
    const deadline = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const open = await api('POST', '/api/vacancies', { token: ADMIN.token, body: { title: `E2E Open ${tag()}`, organization: 'E2E Org', status: 'published', province: 'All Nepal', application_deadline: deadline, deadline } });
    assert.equal(open.status, 201);
    cleanup.vacancies.push(open.json.id);
    const quizzes = (await api('GET', '/api/quizzes')).json as any[];
    for (const q of quizzes) {
      const d = await api('GET', `/api/quizzes/${q.id}`);
      if (d.json.questions?.length) { quizSet = d.json.quizSet; quizQuestions = d.json.questions; break; }
    }
  });

  describe('profile', () => {
    it('GET /api/profile reflects the signed-in user', async () => {
      const r = await api('GET', '/api/profile', { token: A.token });
      assert.equal(r.status, 200);
      assert.equal(r.json.id, A.uid);
      assert.equal(r.json.email, A.email);
    });

    it('PUT /api/profile updates editable fields and persists', async () => {
      const r = await api('PUT', '/api/profile', { token: A.token, body: { name: 'E2E Alice', district: 'Kathmandu', phone: '9800000000' } });
      assert.equal(r.status, 200);
      assert.equal(r.json.name, 'E2E Alice');
      const again = await api('GET', '/api/profile', { token: A.token });
      assert.equal(again.json.name, 'E2E Alice');
      assert.equal(again.json.district, 'Kathmandu');
    });

    it('PUT /api/profile ignores protected fields (role, status, id, email, isSubscriber)', async () => {
      const r = await api('PUT', '/api/profile', { token: A.token, body: { role: 'super_admin', status: 'active', isSubscriber: true, id: B.uid, email: 'evil@example.com', name: 'E2E Alice' } });
      assert.equal(r.status, 200);
      assert.notEqual(r.json.role, 'super_admin');
      assert.equal(r.json.id, A.uid);
      assert.equal(r.json.email, A.email);
      assert.notEqual(r.json.isSubscriber, true);
      // still not an admin
      assert.equal((await api('GET', '/api/admin/team', { token: A.token })).status, 403);
      // other user unaffected
      const b = await api('GET', '/api/profile', { token: B.token });
      assert.equal(b.json.id, B.uid);
      assert.notEqual(b.json.name, 'E2E Alice');
    });
  });

  describe('applications', () => {
    let appId = '';

    it('POST /api/applications creates under the caller (spoofed userId ignored)', async () => {
      const r = await api('POST', '/api/applications', { token: A.token, body: { vacancyId, status: 'Bookmarked', notes: 'e2e', userId: B.uid } });
      assert.equal(r.status, 201);
      assert.equal(r.json.userId, A.uid);
      assert.equal(r.json.vacancyId, vacancyId);
      assert.ok(r.json.id);
      appId = r.json.id;
    });

    it('POST /api/applications requires vacancyId', async () => {
      assert.equal((await api('POST', '/api/applications', { token: A.token, body: {} })).status, 400);
    });

    it('GET /api/applications lists only the caller\'s', async () => {
      const a = await api('GET', '/api/applications', { token: A.token });
      assert.equal(a.status, 200);
      assert.ok(a.json.some((x: any) => x.id === appId));
      assert.ok(a.json.every((x: any) => x.userId === A.uid));
      const b = await api('GET', '/api/applications', { token: B.token });
      assert.equal(b.status, 200);
      assert.ok(!b.json.some((x: any) => x.id === appId));
    });

    it('B cannot update or delete A\'s application', async () => {
      const put = await api('PUT', `/api/applications/${appId}`, { token: B.token, body: { status: 'Applied' } });
      assert.equal(put.status, 404);
      await api('DELETE', `/api/applications/${appId}`, { token: B.token });
      const a = await api('GET', '/api/applications', { token: A.token });
      assert.ok(a.json.some((x: any) => x.id === appId), 'A\'s application must survive B\'s delete');
    });

    it('A can update; userId/id cannot be rewritten', async () => {
      const r = await api('PUT', `/api/applications/${appId}`, { token: A.token, body: { status: 'Applied', notes: 'updated', userId: B.uid, id: 'other' } });
      assert.equal(r.status, 200);
      assert.equal(r.json.status, 'Applied');
      assert.equal(r.json.userId, A.uid);
      assert.equal(r.json.id, appId);
    });

    it('re-POSTing the same vacancy updates instead of duplicating', async () => {
      const r = await api('POST', '/api/applications', { token: A.token, body: { vacancyId, status: 'Interview' } });
      assert.equal(r.status, 200);
      const list = (await api('GET', '/api/applications', { token: A.token })).json.filter((x: any) => x.vacancyId === vacancyId);
      assert.equal(list.length, 1);
      assert.equal(list[0].status, 'Interview');
    });

    it('deadline-radar flags the saved vacancy', async () => {
      const r = await api('GET', '/api/notifications/deadline-radar', { token: A.token });
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json.radar));
      const row = r.json.radar.find((x: any) => x.vacancyId === vacancyId);
      if (row) assert.equal(row.isSavedByUser, true);
      const b = await api('GET', '/api/notifications/deadline-radar', { token: B.token });
      assert.ok(!b.json.radar.some((x: any) => x.isSavedByUser));
    });

    it('A deletes the application', async () => {
      const r = await api('DELETE', `/api/applications/${appId}`, { token: A.token });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      const a = await api('GET', '/api/applications', { token: A.token });
      assert.ok(!a.json.some((x: any) => x.id === appId));
    });
  });

  describe('job alert preferences', () => {
    it('save then read back; isolated per user', async () => {
      const prefs = { enabled: true, province: 'Bagmati', district: 'Lalitpur', channels: { inApp: true, email: false, push: false } };
      const save = await api('POST', '/api/user/job-alerts/preferences', { token: A.token, body: prefs });
      assert.equal(save.status, 200);
      assert.equal(save.json.success, true);
      assert.equal(save.json.preferences.province, 'Bagmati');
      const read = await api('GET', '/api/user/job-alerts/preferences', { token: A.token });
      assert.equal(read.status, 200);
      assert.equal(read.json.province, 'Bagmati');
      assert.equal(read.json.district, 'Lalitpur');
      const other = await api('GET', '/api/user/job-alerts/preferences', { token: B.token });
      assert.equal(other.status, 200);
      assert.notEqual(other.json.district, 'Lalitpur');
    });
  });

  describe('quiz submit + leaderboard', () => {
    let attemptId = '';

    it('POST /api/quizzes/submit scores and stores under the caller\'s uid', async () => {
      assert.ok(quizSet, 'need a seeded quiz set with questions');
      const answers: Record<string, number> = {};
      const correct = (q: any): any => q.questionType === 'multiple_select' || Array.isArray(q.correctAnswers)
        ? q.correctAnswers
        : q.questionType === 'true_false' && typeof q.isTrue === 'boolean' ? q.isTrue
        : (typeof q.correctOption === 'number' ? q.correctOption : 0);
      for (const q of quizQuestions) answers[q.id] = correct(q);
      const r = await api('POST', '/api/quizzes/submit', { token: A.token, body: { quizSetId: quizSet.id, answers, timeTakenSeconds: 42, userId: B.uid, userName: 'Spoofed' } });
      assert.equal(r.status, 200);
      assert.equal(r.json.attempt.userId, A.uid);
      assert.equal(r.json.attempt.source, 'server');
      assert.notEqual(r.json.attempt.userName, 'Spoofed');
      assert.equal(typeof r.json.score, 'number');
      assert.ok(r.json.score > 0, 'all-correct answers should score > 0');
      assert.equal(r.json.incorrect, 0);
      assert.equal(r.json.attempt.totalQuestions, quizQuestions.length);
      assert.ok(Array.isArray(r.json.questions));
      attemptId = r.json.attempt.id;
    });

    it('unknown quiz set -> 404', async () => {
      assert.equal((await api('POST', '/api/quizzes/submit', { token: A.token, body: { quizSetId: `nope_${tag()}` } })).status, 404);
    });

    it('attempt appears in the leaderboards', async () => {
      const lb = await api('GET', `/api/quizzes/${quizSet.id}/leaderboard`);
      assert.equal(lb.status, 200);
      const mine = lb.json.find((a: any) => a.id === attemptId);
      assert.ok(mine, 'attempt on set leaderboard');
      assert.equal(mine.userId, A.uid);
      const enh = await api('GET', `/api/quizzes/enhanced-leaderboard?setId=${quizSet.id}`);
      assert.ok(enh.json.some((a: any) => a.id === attemptId));
    });
  });

  describe('AI routes (fallback content when no Gemini key)', () => {
    it('POST /api/ai-assistant/chat', async () => {
      const r = await api('POST', '/api/ai-assistant/chat', { token: A.token, body: { message: 'Which vacancies are closing this week?' } });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      assert.ok(r.json.data);
      assert.ok(typeof r.json.data.replySummary === 'string' && r.json.data.replySummary.length > 0);
      assert.ok(Array.isArray(r.json.data.databaseMatches));
    });

    it('POST /api/quizzes/ai-explain', async () => {
      const r = await api('POST', '/api/quizzes/ai-explain', { token: A.token, body: { questionText: 'Capital of Nepal?', selectedOption: 'Pokhara', correctOptionText: 'Kathmandu', topic: 'GK' } });
      assert.equal(r.status, 200);
      assert.ok(r.json.explanationEn);
      assert.ok(r.json.explanationNp);
    });

    it('POST /api/match', async () => {
      const r = await api('POST', '/api/match', { token: A.token, body: { vacancyId } });
      assert.equal(r.status, 200);
      assert.ok(r.json && typeof r.json === 'object');
      assert.equal((await api('POST', '/api/match', { token: A.token, body: { vacancyId: `nope_${tag()}` } })).status, 404);
    });

    it('POST /api/parse-resume', async () => {
      const r = await api('POST', '/api/parse-resume', { token: A.token, body: { resumeText: 'Bachelor in Computer Science, 3 years of software experience in Kathmandu. Age 27.' } });
      assert.equal(r.status, 200);
      assert.ok(r.json && typeof r.json === 'object');
      assert.equal((await api('POST', '/api/parse-resume', { token: A.token, body: { resumeText: 'x' } })).status, 400);
    });

    it('POST /api/subjective-evaluations/evaluate', async () => {
      const qs = (await api('GET', '/api/subjective-questions')).json;
      const r = await api('POST', '/api/subjective-evaluations/evaluate', { token: A.token, body: { questionId: qs[0].id, candidateAnswer: 'Federalism distributes power between the centre, provinces and local levels under the Constitution of Nepal 2015, ensuring local self governance and accountability.' } });
      assert.equal(r.status, 200);
      const ev = r.json.evaluation || r.json;
      assert.equal(typeof ev.totalScore, 'number');
      assert.equal((await api('POST', '/api/subjective-evaluations/evaluate', { token: A.token, body: { questionId: qs[0].id, candidateAnswer: 'short' } })).status, 400);
    });

    it('POST /api/ai/personalized-practice', async () => {
      const r = await api('POST', '/api/ai/personalized-practice', { token: A.token, body: { weakAreas: ['Constitution'], count: 3 } });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      assert.ok(Array.isArray(r.json.questions));
      assert.ok(r.json.questions.length > 0);
    });
  });

  describe('AI daily cap', { skip: process.env.E2E_AI_LIMIT ? false : 'set E2E_AI_LIMIT=<n> and start the server with AI_DAILY_LIMIT=<n> (see README); run with --test-name-pattern "AI daily cap"' }, () => {
    it('returns 429 after the daily limit', async () => {
      const limit = Number(process.env.E2E_AI_LIMIT);
      const u = await createUser(null);
      for (let i = 0; i < limit; i++) {
        const r = await api('POST', '/api/quizzes/ai-explain', { token: u.token, body: { questionText: `q${i}`, selectedOption: 'a', correctOptionText: 'b' } });
        assert.equal(r.status, 200, `request ${i + 1} within cap`);
      }
      const over = await api('POST', '/api/quizzes/ai-explain', { token: u.token, body: { questionText: 'over', selectedOption: 'a', correctOptionText: 'b' } });
      assert.equal(over.status, 429);
      assert.equal(over.json.limit, limit);
    });
  });

  describe('in-app notifications', () => {
    it('scan-alerts creates notifications for the caller only', async () => {
      const r = await api('POST', '/api/notifications/scan-alerts', { token: B.token, body: {} });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      assert.equal(typeof r.json.matchesCreated, 'number');
      assert.equal(typeof r.json.remindersCreated, 'number');
      assert.ok(r.json.matchesCreated >= 1, 'open published vacancy should create a match alert');
      const again = await api('POST', '/api/notifications/scan-alerts', { token: B.token, body: {} });
      assert.equal(again.json.matchesCreated, 0, 'second scan must dedupe');
    });

    let mine: any[] = [];
    let own: any;

    it('GET /api/notifications/in-app lists with stats', async () => {
      const r = await api('GET', '/api/notifications/in-app', { token: B.token });
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json.notifications));
      assert.equal(r.json.totalCount, r.json.notifications.length);
      assert.equal(typeof r.json.stats.unreadCount, 'number');
      mine = r.json.notifications;
      own = mine.find(n => n.userId === B.uid);
    });

    it('A cannot see B\'s notifications', async () => {
      const a = await api('GET', '/api/notifications/in-app', { token: A.token });
      assert.ok(a.json.notifications.every((n: any) => n.userId === A.uid || n.userId === 'all'));
    });

    it('A cannot mark-read or delete B\'s notification (404)', async () => {
      assert.ok(own, 'scan should have produced at least one notification for B');
      assert.equal((await api('PATCH', `/api/notifications/in-app/${own.id}/read`, { token: A.token })).status, 404);
      assert.equal((await api('DELETE', `/api/notifications/in-app/${own.id}`, { token: A.token })).status, 404);
      const b = await api('GET', '/api/notifications/in-app', { token: B.token });
      const still = b.json.notifications.find((n: any) => n.id === own.id);
      assert.ok(still);
      assert.equal(still.isRead, false);
    });

    it('B marks one read', async () => {
      const r = await api('PATCH', `/api/notifications/in-app/${own.id}/read`, { token: B.token });
      assert.equal(r.status, 200);
      assert.equal(r.json.notification.isRead, true);
      const b = await api('GET', '/api/notifications/in-app?unreadOnly=true', { token: B.token });
      assert.ok(!b.json.notifications.some((n: any) => n.id === own.id));
    });

    it('B marks all read (both routes)', async () => {
      const r = await api('POST', '/api/notifications/in-app/mark-all-read', { token: B.token });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      const after1 = await api('GET', '/api/notifications/in-app', { token: B.token });
      assert.equal(after1.json.unreadCount, 0);
      const alias = await api('POST', '/api/notifications/mark-all-read', { token: B.token });
      assert.equal(alias.status, 200);
      assert.equal(alias.json.unreadCount, 0);
    });

    it('B deletes one', async () => {
      const r = await api('DELETE', `/api/notifications/in-app/${own.id}`, { token: B.token });
      assert.equal(r.status, 200);
      const b = await api('GET', '/api/notifications/in-app', { token: B.token });
      assert.ok(!b.json.notifications.some((n: any) => n.id === own.id));
      assert.equal((await api('DELETE', `/api/notifications/in-app/${own.id}`, { token: B.token })).status, 404);
    });

    it('legacy POST /api/notifications/mark-read alias works', async () => {
      const r = await api('POST', '/api/notifications/mark-read', { token: B.token, body: { notificationId: 'does-not-exist' } });
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
    });

    it('GET /api/notifications (delivery logs) for a normal user only returns own-address logs', async () => {
      const r = await api('GET', '/api/notifications', { token: A.token });
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json));
      assert.ok(r.json.every((l: any) => String(l.recipientPhoneOrEmail).toLowerCase() === A.email.toLowerCase()));
    });
  });

  describe('feedback with identity', () => {
    it('signed-in feedback/report take identity from the token, not the body', async () => {
      const f = await api('POST', '/api/beta/feedback', { token: A.token, body: { title: `e2e ${tag()}`, description: 'signed in', userId: B.uid, userEmail: 'spoof@example.com' } });
      assert.equal(f.status, 201);
      assert.equal(f.json.feedback.userId, A.uid);
      assert.equal(f.json.feedback.userEmail, A.email);
      const rep = await api('POST', `/api/vacancies/${vacancyId}/report`, { token: A.token, body: { reportType: 'incorrect_info', description: 'signed', userId: B.uid } });
      assert.equal(rep.status, 201);
      assert.equal(rep.json.report.userId, A.uid);
    });
  });
});

// ===================================================================== ADMIN 2-STEP VERIFICATION
describe('admin 2-step verification', () => {
  let M: TestUser;
  let secret = '';
  let backup: string[] = [];
  before(async () => { M = await createUser('admin'); trackDoc('admin_mfa', M.uid); });

  it('admin role alone is not enough', async () => {
    const r = await api('GET', '/api/admin/team', { token: M.token });
    assert.equal(r.status, 403);
    assert.equal(r.json.code, 'admin_mfa_required');
    assert.equal((await api('POST', '/api/vacancies', { token: M.token, body: { title: 'x', organization: 'y' } })).status, 403);
    const st = await api('GET', '/api/auth/admin-mfa/status', { token: M.token });
    assert.equal(st.status, 200);
    assert.equal(st.json.enrolled, false);
    assert.equal(st.json.verified, false);
  });

  it('candidates cannot use the 2-step routes or learn the admin path', async () => {
    assert.equal((await api('GET', '/api/auth/admin-mfa/status', { token: A.token })).status, 403);
    assert.equal((await api('POST', '/api/auth/admin-mfa/setup', { token: A.token, body: {} })).status, 403);
    assert.equal((await api('GET', '/api/auth/admin-path', { token: A.token })).status, 403);
    assert.equal((await api('GET', '/api/auth/admin-path')).status, 401);
  });

  it('enrol: wrong code refused, right code gives 8 backup codes and a session pass', async () => {
    const setup = await api('POST', '/api/auth/admin-mfa/setup', { token: M.token, body: {} });
    assert.equal(setup.status, 200);
    secret = setup.json.secret;
    assert.match(setup.json.otpauthUrl, /^otpauth:\/\/totp\//);
    assert.equal((await api('POST', '/api/auth/admin-mfa/enable', { token: M.token, body: { code: '000000' } })).status, 400);
    const en = await api('POST', '/api/auth/admin-mfa/enable', { token: M.token, body: { code: await totpNow(secret) } });
    assert.equal(en.status, 200, en.text);
    backup = en.json.backupCodes;
    assert.equal(backup.length, 8);
    assert.equal((await api('POST', '/api/auth/admin-mfa/setup', { token: M.token, body: {} })).status, 409, 'no second enrolment');
    assert.equal((await api('GET', '/api/admin/team', { token: M.token })).status, 403, 'old token has no pass yet');
    await refreshToken(M);
    assert.equal((await api('GET', '/api/admin/team', { token: M.token })).status, 200);
    const path = await api('GET', '/api/auth/admin-path', { token: M.token });
    assert.ok([200, 503].includes(path.status));
    if (path.status === 200) assert.match(path.json.path, /^\/[a-z0-9]{8,16}$/);
  });

  it('a new sign-in needs the code again; codes cannot be replayed; backup codes work once', async () => {
    await sleep(1100); // auth_time has 1 s resolution
    const fresh = await createUserSession(M);
    assert.equal((await api('GET', '/api/admin/team', { token: fresh.token })).status, 403, 'new session must verify');
    // the code used at enrolment (same step) is refused as a replay; a later/adjacent unused one works
    let ok = await api('POST', '/api/auth/admin-mfa/verify', { token: fresh.token, body: { code: await totpNow(secret) } });
    if (ok.status !== 200) ok = await api('POST', '/api/auth/admin-mfa/verify', { token: fresh.token, body: { code: await totpNow(secret, 1) } });
    assert.equal(ok.status, 200, ok.text);
    await refreshToken(fresh);
    assert.equal((await api('GET', '/api/admin/team', { token: fresh.token })).status, 200);
    // ID tokens are self-contained: the older session loses its pass at its next token refresh (<= 1 hour).
    // Only checkable live: the Auth emulator stamps refreshed tokens with the user's LATEST auth_time,
    // while production keeps each session's own sign-in time.
    if (MODE === 'live') {
      await refreshToken(M);
      assert.equal((await api('GET', '/api/admin/team', { token: M.token })).status, 403, 'the older session lost its pass');
    }

    const b1 = await api('POST', '/api/auth/admin-mfa/verify', { token: M.token, body: { code: backup[0].toUpperCase() } });
    assert.equal(b1.status, 200, b1.text);
    assert.equal(b1.json.backupCodesLeft, 7);
    assert.equal((await api('POST', '/api/auth/admin-mfa/verify', { token: M.token, body: { code: backup[0] } })).status, 400, 'backup code is single-use');
  });

  it('locks after 5 wrong codes', async () => {
    // The reused backup code above already counted as one wrong try.
    let last: any;
    for (let i = 0; i < 5; i++) {
      last = await api('POST', '/api/auth/admin-mfa/verify', { token: M.token, body: { code: '000001' } });
      if (last.status !== 400 || last.json.attemptsLeft === 0) break;
    }
    assert.ok(last.json.attemptsLeft === 0 || last.status === 429, `locked within 5 wrong codes: ${last.text}`);
    const locked = await api('POST', '/api/auth/admin-mfa/verify', { token: M.token, body: { code: backup[1] } });
    assert.equal(locked.status, 429, 'even a right code waits out the lock');
  });

  it('super admin reset requires super admin', async () => {
    assert.equal((await api('POST', '/api/admin/mfa-reset', { token: ADMIN.token, body: { uid: M.uid } })).status, 403);
  });
});

// ===================================================================== ADMIN FLOWS
describe('admin flows', () => {
  describe('vacancy lifecycle', () => {
    it('create -> update -> status -> public visibility -> delete', async () => {
      const title = `E2E Vacancy ${tag()}`;
      const c = await api('POST', '/api/vacancies', { token: ADMIN.token, body: { title, organization: 'E2E Org', status: 'draft' } });
      assert.equal(c.status, 201);
      const id = c.json.id;
      cleanup.vacancies.push(id);
      assert.equal(c.json.status, 'draft');
      assert.ok(c.json.slug);

      assert.equal((await api('POST', '/api/vacancies', { token: ADMIN.token, body: { organization: 'x' } })).status, 400, 'title required');
      assert.equal((await api('POST', '/api/vacancies', { token: ADMIN.token, body: { title: 'x' } })).status, 400, 'org required');

      const u = await api('PUT', `/api/vacancies/${id}`, { token: ADMIN.token, body: { title: `${title} v2` } });
      assert.equal(u.status, 200);
      assert.equal(u.json.title, `${title} v2`);
      assert.equal(u.json.id, id);

      assert.equal((await api('PATCH', `/api/vacancies/${id}/status`, { token: ADMIN.token, body: { status: 'bogus' } })).status, 400);
      const s = await api('PATCH', `/api/vacancies/${id}/status`, { token: ADMIN.token, body: { status: 'published', verified_by: 'e2e' } });
      assert.equal(s.status, 200);
      assert.ok(['published', 'closing_soon'].includes(s.json.status), `status ${s.json.status}`);

      const pub = await api('GET', `/api/vacancies/${id}`);
      assert.equal(pub.status, 200, 'published vacancy is public');

      assert.equal((await api('PUT', `/api/vacancies/missing_${tag()}`, { token: ADMIN.token, body: {} })).status, 404);

      const d = await api('DELETE', `/api/vacancies/${id}`, { token: ADMIN.token });
      assert.equal(d.status, 200);
      assert.equal(d.json.success, true);
      assert.equal((await api('GET', `/api/vacancies/${id}?includeUnpublished=true`, { token: ADMIN.token })).status, 404);
      assert.equal((await api('DELETE', `/api/vacancies/${id}`, { token: ADMIN.token })).status, 404);
    });
  });

  describe('quiz bank', () => {
    it('create -> list/filter -> update -> delete', async () => {
      const text = `E2E question ${tag()}?`;
      const c = await api('POST', '/api/quiz-bank', { token: ADMIN.token, body: { questionText: text, options: ['a', 'b', 'c', 'd'], correctOption: 2, subject: 'E2E', status: 'draft' } });
      assert.equal(c.status, 201);
      const id = c.json.id;
      cleanup.questions.push(id);
      assert.equal(c.json.correctOption, 2);

      const list = await api('GET', `/api/quiz-bank?search=${encodeURIComponent(text)}`, { token: ADMIN.token });
      assert.equal(list.status, 200);
      assert.ok(list.json.some((q: any) => q.id === id));

      const u = await api('PUT', `/api/quiz-bank/${id}`, { token: ADMIN.token, body: { explanation: 'updated by e2e', correctOption: 1 } });
      assert.equal(u.status, 200);
      assert.equal(u.json.explanation, 'updated by e2e');
      assert.equal(u.json.correctOption, 1);
      assert.equal((await api('PUT', `/api/quiz-bank/missing_${tag()}`, { token: ADMIN.token, body: {} })).status, 404);

      const d = await api('DELETE', `/api/quiz-bank/${id}`, { token: ADMIN.token });
      assert.equal(d.status, 200);
      const after1 = await api('GET', `/api/quiz-bank?search=${encodeURIComponent(text)}`, { token: ADMIN.token });
      assert.ok(!after1.json.some((q: any) => q.id === id));
    });
  });

  describe('admin team', () => {
    it('list, invite, revoke', async () => {
      const l = await api('GET', '/api/admin/team', { token: ADMIN.token });
      assert.equal(l.status, 200);
      assert.ok(Array.isArray(l.json));
      const email = `e2e-team-${tag()}@example.com`;
      const c = await api('POST', '/api/admin/team', { token: ADMIN.token, body: { name: 'E2E Member', email, role: 'editor' } });
      assert.equal(c.status, 201);
      cleanup.team.push(c.json.id);
      assert.equal(c.json.email, email);
      assert.equal((await api('POST', '/api/admin/team', { token: ADMIN.token, body: { name: 'x' } })).status, 400);
      const after1 = await api('GET', '/api/admin/team', { token: ADMIN.token });
      assert.ok(after1.json.some((m: any) => m.id === c.json.id));
      const d = await api('DELETE', `/api/admin/team/${c.json.id}`, { token: ADMIN.token });
      assert.equal(d.status, 200);
      const gone = await api('GET', '/api/admin/team', { token: ADMIN.token });
      assert.ok(!gone.json.some((m: any) => m.id === c.json.id));
    });
  });

  describe('admin alerts', () => {
    it('create and delete an official alert', async () => {
      const c = await api('POST', '/api/admin-alerts', { token: ADMIN.token, body: { title: `E2E alert ${tag()}`, summary: 'e2e' } });
      assert.equal(c.status, 201);
      cleanup.alerts.push(c.json.id);
      assert.ok((await api('GET', '/api/admin-alerts')).json.some((a: any) => a.id === c.json.id));
      assert.equal((await api('DELETE', `/api/admin-alerts/${c.json.id}`, { token: ADMIN.token })).status, 200);
      assert.ok(!(await api('GET', '/api/admin-alerts')).json.some((a: any) => a.id === c.json.id));
    });
  });

  describe('activity logs', () => {
    it('POST then GET; identity comes from the token', async () => {
      const marker = `e2e-${tag()}`;
      const p = await api('POST', '/api/admin/activity-logs', { token: ADMIN.token, body: { action: marker, details: 'e2e', adminUid: 'spoofed', adminName: 'Spoofed' } });
      assert.equal(p.status, 201);
      assert.equal(p.json.adminUid, ADMIN.uid);
      assert.equal(p.json.adminName, ADMIN.email);
      const g = await api('GET', `/api/admin/activity-logs?q=${marker}`, { token: ADMIN.token });
      assert.equal(g.status, 200);
      assert.ok(g.json.some((l: any) => l.action === marker));
    });
  });

  describe('analytics + maintenance + observability', () => {
    it('GET /api/admin/analytics/overview', async () => {
      const r = await api('GET', '/api/admin/analytics/overview', { token: ADMIN.token });
      assert.equal(r.status, 200);
      assert.ok(r.json && typeof r.json === 'object');
      assert.ok(Object.keys(r.json).length > 0);
    });

    it('error log: anon ingest then admin list + resolve', async () => {
      const msg = `e2e admin-visible error ${tag()}`;
      const ing = await api('POST', '/api/errors/log', { body: { source: 'frontend', message: msg } });
      assert.equal(ing.status, 201);
      const list = await api('GET', '/api/admin/errors', { token: ADMIN.token });
      assert.equal(list.status, 200);
      assert.ok(Array.isArray(list.json.errors));
      assert.equal(typeof list.json.totalCount, 'number');
      assert.ok(list.json.errors.some((e: any) => e.id === ing.json.id));
      const res = await api('PATCH', `/api/admin/errors/${ing.json.id}`, { token: ADMIN.token, body: { resolved: true } });
      assert.equal(res.status, 200);
      assert.equal(res.json.error.resolved, true);
      assert.equal((await api('PATCH', `/api/admin/errors/missing_${tag()}`, { token: ADMIN.token, body: {} })).status, 404);
    });

    it('beta feedback: admin list + status update', async () => {
      const f = await api('POST', '/api/beta/feedback', { body: { title: `e2e fb ${tag()}`, description: 'for admin list' } });
      const list = await api('GET', '/api/admin/beta/feedback', { token: ADMIN.token });
      assert.equal(list.status, 200);
      assert.ok(list.json.feedback.some((x: any) => x.id === f.json.feedback.id));
      const up = await api('PATCH', `/api/admin/beta/feedback/${f.json.feedback.id}`, { token: ADMIN.token, body: { status: 'resolved', adminNotes: 'done' } });
      assert.equal(up.status, 200);
      assert.equal(up.json.feedback.status, 'resolved');
    });

    it('vacancy reports + ai feedback + survey lists', async () => {
      const vac = (await api('GET', '/api/vacancies?flat=true')).json[0];
      const rep = await api('POST', `/api/vacancies/${vac.id}/report`, { body: { reportType: 'expired', description: `e2e ${tag()}` } });
      const list = await api('GET', '/api/admin/vacancy-reports', { token: ADMIN.token });
      assert.equal(list.status, 200);
      assert.ok(list.json.reports.some((r: any) => r.id === rep.json.report.id));
      const up = await api('PATCH', `/api/admin/vacancy-reports/${rep.json.report.id}`, { token: ADMIN.token, body: { status: 'resolved' } });
      assert.ok([200, 400].includes(up.status));
      assert.equal((await api('GET', '/api/admin/beta/survey', { token: ADMIN.token })).status, 200);
      assert.equal((await api('GET', '/api/admin/beta-observability', { token: ADMIN.token })).status, 200);
    });
  });

  describe('broadcast notification', () => {
    it('admin broadcasts; user A sees it as "all"; admin listing includes it; dedupes same-day repeat', async () => {
      const ref = `e2e_${tag()}`;
      const title = `E2E broadcast ${ref}`;
      const body = { type: 'platform_announcement', title, message: 'hello from e2e', vacancyId: ref, priority: 'normal' };
      assert.equal((await api('POST', '/api/admin/notifications/broadcast', { token: ADMIN.token, body: { message: 'no title' } })).status, 400);

      const b = await api('POST', '/api/admin/notifications/broadcast', { token: ADMIN.token, body });
      assert.equal(b.status, 200);
      assert.equal(b.json.success, true);
      const nid = b.json.notification.id;
      assert.equal(b.json.notification.userId, 'all');
      trackDoc('in_app_notifications', nid);

      const dup = await api('POST', '/api/admin/notifications/broadcast', { token: ADMIN.token, body });
      assert.equal(dup.status, 409);

      const userView = await api('GET', '/api/notifications/in-app', { token: A.token });
      const seen = userView.json.notifications.find((n: any) => n.id === nid);
      assert.ok(seen, 'user A sees broadcast');
      assert.equal(seen.userId, 'all');
      assert.equal(seen.isRead, false);

      // per-user read state on a broadcast
      const read = await api('PATCH', `/api/notifications/in-app/${nid}/read`, { token: A.token });
      assert.equal(read.status, 200);
      const aAfter = await api('GET', '/api/notifications/in-app', { token: A.token });
      assert.equal(aAfter.json.notifications.find((n: any) => n.id === nid).isRead, true);
      const bView = await api('GET', '/api/notifications/in-app', { token: B.token });
      assert.equal(bView.json.notifications.find((n: any) => n.id === nid)?.isRead, false, 'read state is per user');

      // per-user dismiss
      assert.equal((await api('DELETE', `/api/notifications/in-app/${nid}`, { token: A.token })).status, 200);
      assert.ok(!(await api('GET', '/api/notifications/in-app', { token: A.token })).json.notifications.some((n: any) => n.id === nid));
      assert.ok((await api('GET', '/api/notifications/in-app', { token: B.token })).json.notifications.some((n: any) => n.id === nid), 'B still sees it');

      const adminList = await api('GET', '/api/admin/notifications/in-app', { token: ADMIN.token });
      assert.equal(adminList.status, 200);
      assert.ok(Array.isArray(adminList.json.notifications));
      assert.equal(typeof adminList.json.totalCount, 'number');
      assert.ok(adminList.json.notifications.some((n: any) => n.id === nid), 'admin listing includes broadcast');

      const logs = await api('GET', '/api/admin/activity-logs?q=BROADCAST', { token: ADMIN.token });
      assert.ok(logs.json.some((l: any) => l.targetId === nid));
    });
  });
});
