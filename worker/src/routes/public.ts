import type { Context } from 'hono';
import type { App, AppEnv } from '../env';
import { isAdminRole, optionalAuth, requireAdmin } from '../lib/auth';
import { cached, edgeCache, invalidate } from '../lib/cache';
import { deleteDoc, getDoc, incrementDoc, setDoc } from '../lib/firestore';
import { bumpCounter, discardCounter, pendingCounter } from '../lib/counters';
import { rateLimit, todayIso } from '../lib/ratelimit';
import { verifyTurnstile } from '../lib/turnstile';
import {
  filterVacancies, findVacancy, getStats, getVacancies, invalidateVacancies, listAll, safeId, type Vac,
} from '../lib/public-vacancies';
import { generateVacancySlug, isVacancyPubliclyVisible, normalizeVacancy } from '../../../src/utils/vacancyUtils';
import { OFFICIAL_SYLLABI } from '../data/syllabus';
import { inBackground } from '../lib/fcm';
import { pushNewVacancy } from '../lib/push-triggers';

const MAX_BODY = 64 * 1024;
const VALID_STATUSES = ['draft', 'pending_review', 'published', 'closing_soon', 'expired', 'archived'];
const today = () => new Date().toISOString().split('T')[0];
const rid = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
const str = (v: unknown, max: number) => (v === undefined || v === null ? '' : String(v)).slice(0, max);
const xml = (s: string) => s.replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[ch]!);

async function readBody(c: Context<AppEnv>): Promise<Record<string, any>> {
  if (Number(c.req.header('content-length') || 0) > MAX_BODY) return { __tooLarge: true };
  const b = await c.req.json().catch(() => ({}));
  return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
}

/** Identity strictly from the verified token (null when anonymous). */
function identity(c: Context<AppEnv>) {
  const u = c.var.user;
  return {
    userId: u ? u.uid : null,
    userEmail: u ? u.email || null : null,
    userName: u ? u.name || (u.email || '').split('@')[0] || null : null,
  };
}

/** Verify a Turnstile token only if one was supplied and a secret is configured. */
async function turnstileOk(c: Context<AppEnv>, body: Record<string, any>): Promise<boolean> {
  const token = c.req.header('cf-turnstile-response') || body.turnstileToken || body['cf-turnstile-response'];
  if (!token || !c.env.TURNSTILE_SECRET) return true;
  return verifyTurnstile(c.env, String(token), c.req.header('CF-Connecting-IP'));
}

/** Parse + guard an anonymous submission; returns body or a Response. */
async function submission(c: Context<AppEnv>): Promise<Record<string, any> | Response> {
  const body = await readBody(c);
  if (body.__tooLarge) return c.json({ error: 'Payload too large.' }, 413);
  if (!(await turnstileOk(c, body))) return c.json({ error: 'Bot verification failed.' }, 403);
  return body;
}

/**
 * Atomically bump per-vacancy and daily counters now (1-2 Firestore writes). Returns the vacancy's new
 * values. Only for rare events (saves); frequent ones (views, apply clicks) use `trackBatched`.
 */
async function track(c: Context<AppEnv>, vacancyId: string | null, inc: { views?: number; saves?: number; applyClicks?: number; searches?: number }) {
  const env = c.env;
  const now = new Date().toISOString();
  const daily: Record<string, number> = {};
  for (const [k, n] of Object.entries(inc)) if (n && n > 0) daily[k] = n;
  const jobs: Promise<any>[] = [];
  let vac: Promise<Record<string, number>> | null = null;
  if (vacancyId) {
    const vinc: Record<string, number> = { views: inc.views || 0, saves: inc.saves || 0, applyClicks: inc.applyClicks || 0 };
    vac = incrementDoc(env, `vacancy_stats/${vacancyId}`, vinc, { lastAt: now });
    jobs.push(vac);
  }
  if (Object.keys(daily).length) jobs.push(incrementDoc(env, `analytics_daily/${todayIso()}`, daily, { date: todayIso() }));
  await Promise.all(jobs);
  return vac ? await vac : {};
}

const statsPath = (id: string) => `vacancy_stats/${id}`;

/**
 * Queue view / apply-click counters in isolate memory (lib/counters.ts): flushed about once a minute,
 * so N hits on a vacancy cost one Firestore write instead of N. Never waits on Firestore.
 */
function trackBatched(c: Context<AppEnv>, vacancyId: string | null, inc: { views?: number; applyClicks?: number }, withDaily = true) {
  const daily: Record<string, number> = {};
  for (const [k, n] of Object.entries(inc)) if (n && n > 0) daily[k] = n;
  if (vacancyId) bumpCounter(c.env, statsPath(vacancyId), { ...daily }, { lastAt: new Date().toISOString() });
  if (withDaily && Object.keys(daily).length) bumpCounter(c.env, `analytics_daily/${todayIso()}`, daily, { date: todayIso() });
}

/** Approximate current counters for a vacancy: cached stats plus this isolate's unflushed hits. */
async function approxStats(c: Context<AppEnv>, vacancyId: string): Promise<{ views: number; saves: number; applyClicks: number }> {
  const stats = await getStats(c.env).catch(() => ({} as Awaited<ReturnType<typeof getStats>>));
  const s = stats[vacancyId];
  const p = pendingCounter(statsPath(vacancyId));
  return {
    views: (s?.views || 0) + (p.views || 0),
    saves: Math.max(0, (s?.saves || 0) + (p.saves || 0)),
    applyClicks: (s?.applyClicks || 0) + (p.applyClicks || 0),
  };
}

async function vacancyExists(c: Context<AppEnv>, id: string): Promise<boolean> {
  if (!id) return false;
  const { all } = await getVacancies(c.env);
  if (all.some((v) => v.id === id)) return true;
  return !!(await getDoc(c.env, `vacancies/${id}`).catch(() => null));
}

export function registerPublic(api: App, root: App) {
  // ------------------------------------------------------------ SEO
  const baseUrl = (c: Context<AppEnv>) => {
    const u = new URL(c.req.url);
    const host = c.req.header('host') || u.host || 'sarkari-sajha.com';
    return `${u.protocol}//${host}`;
  };

  root.get('/robots.txt', (c) => {
    const body = `User-agent: *
Allow: /
Allow: /vacancies
Allow: /vacancies/*
Allow: /vacancy/*
Allow: /quiz
Allow: /quizzes
Allow: /syllabus
Disallow: /admin
Disallow: /admin/*
Disallow: /api/

Sitemap: ${baseUrl(c)}/sitemap.xml
`;
    return c.body(body, 200, { 'Content-Type': 'text/plain; charset=UTF-8', 'Cache-Control': 'public, max-age=3600' });
  });

  root.get('/sitemap.xml', async (c) => {
    const base = baseUrl(c);
    const day = today();
    const { all } = await getVacancies(c.env);
    const staticRoutes = [
      ['', '1.0', 'hourly'], ['/quiz', '0.8', 'daily'], ['/syllabus', '0.8', 'weekly'],
      ['/about', '0.6', 'monthly'], ['/disclaimer', '0.6', 'monthly'],
      ['/privacy', '0.5', 'monthly'], ['/terms', '0.5', 'monthly'], ['/contact', '0.5', 'monthly'],
    ];
    let out = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    for (const [p, pr, cf] of staticRoutes) {
      out += `  <url>\n    <loc>${xml(base + p)}</loc>\n    <lastmod>${day}</lastmod>\n    <changefreq>${cf}</changefreq>\n    <priority>${pr}</priority>\n  </url>\n`;
    }
    for (const v of all) {
      if (!isVacancyPubliclyVisible(v as any)) continue;
      const slug = v.slug || generateVacancySlug(v.title, v.id);
      const lastMod = String(v.updatedAt || v.published_at || v.createdAt || day).substring(0, 10);
      out += `  <url>\n    <loc>${xml(`${base}/vacancies/${encodeURIComponent(slug)}`)}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.85</priority>\n  </url>\n`;
    }
    for (const s of OFFICIAL_SYLLABI) {
      out += `  <url>\n    <loc>${xml(`${base}/syllabus/${encodeURIComponent(s.slug)}`)}</loc>\n    <lastmod>${String(s.verifiedAt || day).substring(0, 10)}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }
    out += `</urlset>`;
    return c.body(out, 200, { 'Content-Type': 'application/xml; charset=UTF-8', 'Cache-Control': 'public, max-age=900' });
  });

  // ------------------------------------------------------------ Vacancies (read)
  const isAdminCaller = (c: Context<AppEnv>) => !!c.var.user && isAdminRole(c.var.user.role);

  // Public list: edge-cached 60s (admin `includeUnpublished` views bypass it and are never stored).
  api.get('/vacancies', edgeCache('vacancies', 60, 'public, max-age=30, stale-while-revalidate=120'), optionalAuth, async (c) => {
    const q = c.req.query();
    const adminUnpublished = q.includeUnpublished === 'true' && isAdminCaller(c);
    c.header('Cache-Control', adminUnpublished ? 'private, no-store' : 'public, max-age=30, stale-while-revalidate=120');

    // Vacancies and their view/save counters are independent: load them in parallel.
    const [{ all, facets }, stats] = await Promise.all([getVacancies(c.env, adminUnpublished), getStats(c.env)]);
    let list = adminUnpublished ? all : all.filter((v) => isVacancyPubliclyVisible(v as any));
    list = filterVacancies(list, q);

    const views = (v: Vac) => stats[v.id]?.views || 0;
    const saves = (v: Vac) => stats[v.id]?.saves || 0;
    const sort = q.sortBy || 'newest';
    list = [...list];
    if (sort === 'deadline_soonest') {
      list.sort((a, b) => String(a.application_deadline || a.deadline || '9999-12-31').localeCompare(String(b.application_deadline || b.deadline || '9999-12-31')));
      // Closed notices: most recently closed first.
      if (q.deadline === 'expired') list.reverse();
    } else if (sort === 'most_viewed') list.sort((a, b) => views(b) - views(a));
    else if (sort === 'most_saved') list.sort((a, b) => saves(b) - saves(a));
    else list.sort((a, b) => String(b.published_at || b.createdAt || '2026-01-01').localeCompare(String(a.published_at || a.createdAt || '2026-01-01')));

    const total = list.length;
    const enrich = (v: Vac) => ({ ...v, viewsCount: views(v), savesCount: saves(v) });
    if (q.flat === 'true') return c.json(list.map(enrich));

    const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(q.limit || '12', 10) || 12));
    const start = (page - 1) * limit;
    return c.json({
      data: list.slice(start, start + limit).map(enrich),
      total, page, limit,
      totalPages: Math.ceil(total / limit) || 1,
      facets,
    });
  });

  const counterLimit = rateLimit(120, 60, 'vac-counter');
  api.post('/vacancies/:id/view', optionalAuth, counterLimit, async (c) => {
    const id = safeId(c.req.param('id'));
    if (!(await vacancyExists(c, id))) return c.json({ error: 'Vacancy notice not found' }, 404);
    trackBatched(c, id, { views: 1 });
    const r = await approxStats(c, id);
    return c.json({ success: true, viewsCount: r.views });
  });

  api.post('/vacancies/:id/save', optionalAuth, counterLimit, async (c) => {
    const id = safeId(c.req.param('id'));
    if (!(await vacancyExists(c, id))) return c.json({ error: 'Vacancy notice not found' }, 404);
    const r = await track(c, id, { saves: 1 });
    return c.json({ success: true, savesCount: r.saves ?? 0 });
  });

  api.get('/vacancies/:identifier', optionalAuth, async (c) => {
    const found = await findVacancy(c.env, c.req.param('identifier'));
    if (!found) return c.json({ error: 'Vacancy notice not found' }, 404);
    const v = normalizeVacancy(found) as Vac;
    const adminUnpublished = c.req.query('includeUnpublished') === 'true' && isAdminCaller(c);
    if (adminUnpublished) c.header('Cache-Control', 'private, no-store');
    if (!adminUnpublished && !isVacancyPubliclyVisible(v as any)) {
      return c.json({ error: 'This vacancy is under review or in draft status and not yet publicly available.' }, 403);
    }
    // Batched view counter (no per-view Firestore write); counts are approximate.
    const sid = safeId(v.id);
    trackBatched(c, sid, { views: 1 }, false); // as before: per-vacancy only, not the daily total
    const r = await approxStats(c, sid);
    return c.json({ ...v, viewsCount: r.views, savesCount: r.saves });
  });

  // ------------------------------------------------------------ Vacancies (admin CRUD)
  api.post('/vacancies', requireAdmin, async (c) => {
    const p = await readBody(c);
    if (p.__tooLarge) return c.json({ error: 'Payload too large.' }, 413);
    if (!p.title || typeof p.title !== 'string' || !p.title.trim()) return c.json({ error: 'Vacancy title is required.' }, 400);
    if (!p.organization && !p.org) return c.json({ error: 'Official organization name is required.' }, 400);

    const id = safeId(p.id) || `vac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    if (await getDoc(c.env, `vacancies/${id}`)) return c.json({ error: 'A vacancy with this id already exists.' }, 409);
    const { viewsCount: _v, savesCount: _s, ...rest } = p;
    const vacancy = normalizeVacancy({
      ...rest,
      id,
      slug: p.slug || generateVacancySlug(p.title, id),
      status: p.status || 'draft',
      createdAt: p.createdAt || today(),
      updatedAt: today(),
    });
    await setDoc(c.env, `vacancies/${id}`, vacancy as any);
    await invalidateVacancies(c.env);
    inBackground(c, pushNewVacancy(c.env, null, vacancy as any));
    return c.json(vacancy, 201);
  });

  api.put('/vacancies/:id', requireAdmin, async (c) => {
    const existing = await findVacancy(c.env, c.req.param('id'));
    if (!existing) return c.json({ error: 'Vacancy not found' }, 404);
    const p = await readBody(c);
    if (p.__tooLarge) return c.json({ error: 'Payload too large.' }, 413);
    const { viewsCount: _v, savesCount: _s, ...rest } = p;
    const updated = normalizeVacancy({
      ...existing,
      ...rest,
      id: existing.id,
      slug: p.slug || existing.slug || generateVacancySlug(p.title || existing.title, existing.id),
      updatedAt: today(),
    });
    await setDoc(c.env, `vacancies/${safeId(existing.id)}`, updated as any);
    await invalidateVacancies(c.env);
    inBackground(c, pushNewVacancy(c.env, normalizeVacancy(existing) as any, updated as any));
    return c.json(updated);
  });

  api.patch('/vacancies/:id/status', requireAdmin, async (c) => {
    const { status, verified_by } = await readBody(c);
    if (!status || !VALID_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` }, 400);
    }
    const existing = await getDoc(c.env, `vacancies/${safeId(c.req.param('id'))}`);
    if (!existing) return c.json({ error: 'Vacancy not found' }, 404);
    const t = today();
    const patch: Record<string, any> = { status, updatedAt: t };
    if (status === 'published' && !existing.published_at) patch.published_at = t;
    if (verified_by) { patch.verified_by = str(verified_by, 200); patch.verified_at = t; }
    const updated = normalizeVacancy({ ...existing, ...patch });
    await setDoc(c.env, `vacancies/${existing.id}`, updated as any);
    await invalidateVacancies(c.env);
    inBackground(c, pushNewVacancy(c.env, normalizeVacancy(existing) as any, updated as any));
    return c.json(updated);
  });

  api.delete('/vacancies/:id', requireAdmin, async (c) => {
    const existing = await findVacancy(c.env, c.req.param('id'));
    if (!existing) return c.json({ error: 'Vacancy not found' }, 404);
    const id = safeId(existing.id);
    await deleteDoc(c.env, `vacancies/${id}`);
    discardCounter(statsPath(id));
    await deleteDoc(c.env, `vacancy_stats/${id}`).catch(() => {});
    await invalidateVacancies(c.env);
    return c.json({ success: true, message: 'Vacancy deleted successfully' });
  });

  // ------------------------------------------------------------ Syllabus
  /** Old demo syllabus pages from the seed data (no official source): never shown. */
  const DEMO_SYLLABUS_IDS = new Set(['post_kharidar', 'post_nasu', 'post_nrb_bank', 'post_sakha_adhikrit']);
  /** Firestore syllabus_posts (admin-added) plus the official syllabi bundled with the Worker; bundled ones win on the same id. */
  const loadSyllabus = (env: AppEnv['Bindings']) =>
    cached(env, 'syllabus:all:v3', 300, async () => {
      const fromDb = (await listAll(env, 'syllabus_posts')).filter(
        (p: any) => !DEMO_SYLLABUS_IDS.has(String(p.id)) && p.isDemo !== true && p.status !== 'archived',
      );
      const bundledIds = new Set(OFFICIAL_SYLLABI.map((s) => s.id));
      return [...OFFICIAL_SYLLABI, ...fromDb.filter((p: any) => !bundledIds.has(p.id))];
    }, { swr: 86_400 });

  const SYLLABUS_CC = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';

  api.get('/syllabus', edgeCache('syllabus', 600, SYLLABUS_CC), async (c) => {
    const { search, level } = c.req.query();
    let list = [...(await loadSyllabus(c.env))].sort((a: any, b: any) => (Number(a.rank) || 99) - (Number(b.rank) || 99));
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((p) => String(p.name || '').toLowerCase().includes(q) || String(p.nameNp || '').includes(q) || String(p.code || '').toLowerCase().includes(q));
    }
    if (level) list = list.filter((p) => String(p.level || '').toLowerCase().includes(level.toLowerCase()));
    c.header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    return c.json(list);
  });

  api.get('/syllabus/:id', edgeCache('syllabus', 600, SYLLABUS_CC), async (c) => {
    const ident = c.req.param('id');
    const list = await loadSyllabus(c.env);
    const post = list.find((p) => p.id === ident || p.slug === ident.toLowerCase() || String(p.code || '').toLowerCase() === ident.toLowerCase());
    if (!post) return c.json({ error: 'Syllabus post not found' }, 404);
    c.header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    return c.json(post);
  });

  // ------------------------------------------------------------ Admin alerts
  const loadAlerts = (env: AppEnv['Bindings']) => cached(env, 'admin_alerts:all', 60, () => listAll(env, 'admin_alerts'));

  api.get('/admin-alerts', async (c) => {
    const { type, category, urgentOnly } = c.req.query();
    let list = [...(await loadAlerts(c.env))];
    list.sort((a, b) => String(b.publishDate || '').localeCompare(String(a.publishDate || '')) || (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    if (type && type !== 'all') list = list.filter((a) => a.alertType === type);
    if (category && category !== 'all') list = list.filter((a) => a.category === category);
    if (urgentOnly === 'true') list = list.filter((a) => a.urgent);
    c.header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    return c.json(list);
  });

  api.post('/admin-alerts', requireAdmin, async (c) => {
    const b = await readBody(c);
    const title = str(b.title, 500);
    const summary = str(b.summary, 5000);
    const now = Date.now();
    const alert: Record<string, any> = {
      id: `alert_${now}_${Math.random().toString(36).substring(2, 5)}`,
      title: title || 'Official Administrative Notice',
      titleNp: str(b.titleNp, 500) || title || 'आधिकारिक सूचना',
      organization: str(b.organization, 200) || 'Public Service Commission',
      category: str(b.category, 100) || 'Lok Sewa (PSC)',
      alertType: str(b.alertType, 50) || 'exam_routine',
      noticeNumber: str(b.noticeNumber, 100) || `सूचना नं. ${Math.floor(100 + Math.random() * 900)}/०८१-८२`,
      publishDate: today(),
      effectiveExamDate: b.effectiveExamDate ? str(b.effectiveExamDate, 50) : undefined,
      pdfDownloadUrl: b.pdfDownloadUrl ? str(b.pdfDownloadUrl, 1000) : undefined,
      summary,
      summaryNp: str(b.summaryNp, 5000) || summary,
      urgent: Boolean(b.urgent),
      createdAtMs: now,
    };
    await setDoc(c.env, `admin_alerts/${alert.id}`, alert);
    await invalidate(c.env, 'admin_alerts:all');
    return c.json(alert, 201);
  });

  api.delete('/admin-alerts/:id', requireAdmin, async (c) => {
    await deleteDoc(c.env, `admin_alerts/${safeId(c.req.param('id'))}`);
    await invalidate(c.env, 'admin_alerts:all');
    return c.json({ success: true, message: 'Alert notice removed' });
  });

  // ------------------------------------------------------------ Analytics tracking (public, per-IP limited)
  const trackLimit = rateLimit(120, 60, 'analytics');
  const vid = (v: unknown) => (typeof v === 'string' && v.trim() ? safeId(v) : null);

  api.post('/analytics/track-view', optionalAuth, trackLimit, async (c) => {
    const b = await readBody(c);
    const id = vid(b.vacancyId);
    trackBatched(c, id, { views: 1 });
    return c.json({ success: true, views: id ? (await approxStats(c, id)).views : 1 });
  });

  api.post('/analytics/track-save', optionalAuth, trackLimit, async (c) => {
    const b = await readBody(c);
    const id = vid(b.vacancyId);
    if (b.action === 'unsave') {
      if (id) {
        const r = await incrementDoc(c.env, `vacancy_stats/${id}`, { saves: -1 }, { lastAt: new Date().toISOString() });
        if (r.saves < 0) await setDoc(c.env, `vacancy_stats/${id}`, { saves: 0 }, { merge: true });
        return c.json({ success: true, saves: Math.max(0, r.saves) });
      }
      return c.json({ success: true, saves: 0 });
    }
    const r = await track(c, id, { saves: 1 });
    return c.json({ success: true, saves: r.saves ?? 0 });
  });

  api.post('/analytics/track-apply-click', optionalAuth, trackLimit, async (c) => {
    const b = await readBody(c);
    const id = vid(b.vacancyId);
    trackBatched(c, id, { applyClicks: 1 });
    return c.json({ success: true, totalClicks: id ? (await approxStats(c, id)).applyClicks : 1 });
  });

  api.post('/analytics/track-search', optionalAuth, trackLimit, async (c) => {
    const b = await readBody(c);
    const term = typeof b.query === 'string' ? b.query.trim() : '';
    if (term.length > 1) {
      let key = term.toLowerCase().slice(0, 80).replace(/\//g, ' ').trim();
      if (!key || /^\.+$/.test(key) || /^__/.test(key)) key = `t:${key}`;
      const now = new Date().toISOString();
      // Batched (lib/counters.ts): repeated searches cost one write per term per flush, not per search.
      bumpCounter(c.env, `search_terms/${key}`, { count: 1 }, {
        term: term.slice(0, 80), lastAt: now,
        ...(typeof b.resultFound === 'boolean' ? { resultFound: b.resultFound } : {}),
        ...(b.category ? { category: str(b.category, 80) } : {}),
      });
      bumpCounter(c.env, `analytics_daily/${todayIso()}`, { searches: 1 }, { date: todayIso() });
    }
    return c.json({ success: true });
  });

  // ------------------------------------------------------------ Anonymous-allowed submissions
  api.post('/errors/log', optionalAuth, rateLimit(30, 60, 'err-log'), async (c) => {
    const b = await submission(c);
    if (b instanceof Response) return b;
    let metadata: any;
    if (b.metadata && typeof b.metadata === 'object') {
      try {
        const s = JSON.stringify(b.metadata);
        if (s.length <= 4000) metadata = JSON.parse(s);
      } catch { /* drop */ }
    }
    const { userId } = identity(c);
    const item = {
      id: rid('err'),
      source: str(b.source, 40) || 'frontend',
      message: str(b.message, 5000) || 'Unknown error occurred',
      stack: b.stack ? str(b.stack, 1000) : undefined,
      route: str(b.route || c.req.header('referer') || '/', 500),
      userId,
      metadata,
      timestamp: new Date().toISOString(),
      resolved: false,
    };
    await setDoc(c.env, `client_telemetry_errors/${item.id}`, item);
    return c.json({ success: true, id: item.id }, 201);
  });

  api.post('/beta/feedback', optionalAuth, rateLimit(20, 60, 'beta-fb'), async (c) => {
    const b = await submission(c);
    if (b instanceof Response) return b;
    if (!b.title || !b.description) return c.json({ error: 'Title and description are required for feedback.' }, 400);
    const { userId, userEmail, userName } = identity(c);
    const feedback = {
      id: rid('fb'),
      userId, userEmail, userName,
      type: str(b.type, 50) || 'general_feedback',
      title: str(b.title, 200).trim(),
      description: str(b.description, 5000).trim(),
      contextUrl: str(b.contextUrl, 500) || '/',
      relatedId: b.relatedId ? str(b.relatedId, 200) : undefined,
      rating: typeof b.rating === 'number' && isFinite(b.rating) ? b.rating : 5,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    await setDoc(c.env, `beta_feedbacks/${feedback.id}`, feedback);
    return c.json({ success: true, message: 'Thank you! Your feedback has been recorded by our editorial and technical team.', feedback }, 201);
  });

  api.post('/vacancies/:id/report', optionalAuth, rateLimit(20, 60, 'vac-report'), async (c) => {
    const b = await submission(c);
    if (b instanceof Response) return b;
    if (!b.description || !b.reportType) return c.json({ error: 'Report type and detailed description are required.' }, 400);
    const id = safeId(c.req.param('id'));
    const target = id ? await getDoc(c.env, `vacancies/${id}`).catch(() => null) : null;
    const { userId, userEmail } = identity(c);
    const report = {
      id: rid('rep'),
      vacancyId: c.req.param('id').slice(0, 200),
      vacancyTitle: target ? String(target.title) : 'Government Vacancy Notice',
      organization: target ? String(target.organization || target.org || 'PSC') : 'Lok Sewa Aayog',
      userEmail, userId,
      reportType: str(b.reportType, 50) || 'incorrect_info',
      description: str(b.description, 5000).trim(),
      status: 'pending',
      reportedAt: new Date().toISOString(),
    };
    await setDoc(c.env, `vacancy_reports/${report.id}`, report);
    return c.json({ success: true, message: 'Vacancy verification report submitted. Editorial board will audit the official gazette reference.', report }, 201);
  });

  api.post('/ai-assistant/feedback', optionalAuth, rateLimit(30, 60, 'ai-fb'), async (c) => {
    const b = await submission(c);
    if (b instanceof Response) return b;
    if (!b.rating) return c.json({ error: 'Rating is required (helpful, not_helpful, incorrect).' }, 400);
    const { userId } = identity(c);
    const feedback = {
      id: rid('aifb'),
      messageId: b.messageId ? str(b.messageId, 100) : `msg_${Date.now()}`,
      userQuery: b.userQuery ? str(b.userQuery, 300) : 'General career inquiry',
      aiResponseSnippet: b.aiResponseSnippet ? str(b.aiResponseSnippet, 300) : '',
      rating: b.rating === 'helpful' || b.rating === 'not_helpful' || b.rating === 'incorrect' ? b.rating : 'helpful',
      feedbackText: b.feedbackText ? str(b.feedbackText, 5000).trim() : undefined,
      userId,
      createdAt: new Date().toISOString(),
    };
    await setDoc(c.env, `ai_feedback/${feedback.id}`, feedback);
    return c.json({ success: true, message: 'Thank you for rating this AI guidance. Your feedback reinforces our grounded accuracy.', feedback }, 201);
  });

  api.post('/beta/survey', optionalAuth, rateLimit(10, 60, 'beta-survey'), async (c) => {
    const b = await submission(c);
    if (b instanceof Response) return b;
    if (!b.answers || typeof b.answers !== 'object' || Array.isArray(b.answers)) return c.json({ error: 'Survey answers object is required.' }, 400);
    let answers: Record<string, any>;
    try {
      const s = JSON.stringify(b.answers);
      if (s.length > 20000) return c.json({ error: 'Survey answers too large.' }, 413);
      answers = JSON.parse(s);
    } catch { return c.json({ error: 'Survey answers object is required.' }, 400); }
    const { userId, userEmail, userName } = identity(c);
    const submissionDoc = { id: rid('srv'), userId, userEmail, userName, answers, submittedAt: new Date().toISOString() };
    await setDoc(c.env, `candidate_surveys/${submissionDoc.id}`, submissionDoc);
    return c.json({ success: true, message: 'Thank you for completing the SarkariSajha Beta Launch Survey!', submission: submissionDoc }, 201);
  });
}
