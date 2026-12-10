// Vacancy data access + filtering for the PUBLIC route group.
import type { Env } from '../env';
import { cached, invalidate } from './cache';
import { getDoc, listDocs, runQuery, type Doc } from './firestore';
import { normalizeVacancy, generateVacancySlug, isVacancyPubliclyVisible } from '../../../src/utils/vacancyUtils';

export const VAC_CACHE_KEY = 'vacancies:all';
const STATS_CACHE_KEY = 'vacancies:stats';
const TTL = 60;

export type Vac = Record<string, any>;
export interface VacBundle { all: Vac[]; facets: { districts: string[]; organizations: string[]; subjects: string[] } }

/** Page through a whole (small) collection, capped. */
export async function listAll(env: Env, collection: string, maxPages = 6): Promise<Doc[]> {
  const out: Doc[] = [];
  let token: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const r = await listDocs(env, collection, 300, token);
    out.push(...r.docs);
    token = r.nextPageToken;
    if (!token) break;
  }
  return out;
}

async function loadAll(env: Env): Promise<Vac[]> {
  const docs = await listAll(env, 'vacancies');
  return docs.map((d) => normalizeVacancy(d) as Vac);
}

export function buildFacets(all: Vac[]): VacBundle['facets'] {
  const districts = new Set<string>(), orgs = new Set<string>(), subjects = new Set<string>();
  for (const v of all) {
    if (!isVacancyPubliclyVisible(v as any)) continue;
    if (v.district) districts.add(v.district);
    if (v.shortOrg) orgs.add(v.shortOrg);
    if (v.organization) orgs.add(v.organization);
    if (Array.isArray(v.eligibleFields)) v.eligibleFields.forEach((f: string) => subjects.add(f));
  }
  return {
    districts: [...districts].filter(Boolean).slice(0, 20),
    organizations: [...orgs].filter(Boolean).slice(0, 15),
    subjects: [...subjects].filter(Boolean).slice(0, 20),
  };
}

/** Normalised vacancies + facets. `fresh` bypasses the cache (admin views). */
export async function getVacancies(env: Env, fresh = false): Promise<VacBundle> {
  const produce = async () => {
    const all = await loadAll(env);
    return { all, facets: buildFacets(all) };
  };
  // A stale copy (up to 1 day) is served while a refresh runs, so cold isolates don't wait on Firestore.
  // Admin writes invalidate() it immediately.
  return fresh ? produce() : cached(env, VAC_CACHE_KEY, TTL, produce, { swr: 86_400 });
}

export type StatsMap = Record<string, { views: number; saves: number; applyClicks: number }>;
export async function getStats(env: Env): Promise<StatsMap> {
  return cached(env, STATS_CACHE_KEY, TTL, async () => {
    const m: StatsMap = {};
    for (const d of await listAll(env, 'vacancy_stats', 4)) {
      m[d.id] = { views: Number(d.views) || 0, saves: Number(d.saves) || 0, applyClicks: Number(d.applyClicks) || 0 };
    }
    return m;
  }, { swr: 86_400 });
}

export const invalidateVacancies = (env: Env) => invalidate(env, VAC_CACHE_KEY);

/** Doc ids cannot contain '/' and some reserved shapes. */
export const safeId = (s: unknown): string =>
  String(s ?? '').trim().replace(/[\/\\?#%\s]+/g, '_').replace(/^\.+$/, '_').replace(/^__.*__$/, '_x').slice(0, 150);

/** Fresh lookup by id, stored slug, or generated slug. */
export async function findVacancy(env: Env, identifier: string): Promise<Vac | null> {
  const ident = String(identifier);
  const id = safeId(ident);
  // Id lookup and slug query run in parallel (site links use slugs, so the id read usually misses).
  const bySlugP = runQuery(env, { collection: 'vacancies', where: [['slug', '==', ident]], limit: 1 });
  bySlugP.catch(() => {}); // avoid an unhandled rejection if we return early below
  if (id === ident && id) {
    const d = await getDoc(env, `vacancies/${id}`);
    if (d) return d;
  }
  const bySlug = await bySlugP;
  if (bySlug[0]) return bySlug[0];
  const { all } = await getVacancies(env);
  const hit = all.find((v) => v.id === ident || v.slug === ident || generateVacancySlug(v.title, v.id) === ident);
  // The list may be cached (KV is eventually consistent): only trust a hit that still exists.
  if (!hit || hit.id === id) return null;
  return await getDoc(env, `vacancies/${hit.id}`);
}

const lc = (x: any) => String(x ?? '').toLowerCase();
const has = (x: any, q: string) => !!x && lc(x).includes(q);
const anyHas = (arr: any, q: string) => Array.isArray(arr) && arr.some((f) => has(f, q));

export function filterVacancies(list: Vac[], p: Record<string, string | undefined>): Vac[] {
  const { search, province, district, organization, category, qualification, subject, job_level, deadline, status } = p;
  if (search && search.trim()) {
    const q = search.toLowerCase().trim();
    list = list.filter((v) =>
      has(v.title, q) || (v.titleNp && String(v.titleNp).includes(q)) || has(v.position, q) ||
      has(v.organization, q) || has(v.org, q) || has(v.shortOrg, q) || has(v.department, q) ||
      has(v.qualification, q) || has(v.qualifications?.minLevel, q) ||
      has(v.required_field, q) || anyHas(v.eligibleFields, q) || anyHas(v.qualifications?.fields, q) ||
      has(v.province, q) || has(v.district, q) || has(v.noticeNumber, q) || anyHas(v.syllabusPoints, q));
  }
  if (province && province !== 'All' && province !== 'All Nepal') list = list.filter((v) => v.province === province || v.province === 'All Nepal');
  if (district && district !== 'All' && district.trim()) {
    const d = district.toLowerCase().trim();
    list = list.filter((v) => has(v.district, d) || v.province === 'All Nepal');
  }
  if (organization && organization !== 'All' && organization.trim()) {
    const o = organization.toLowerCase().trim();
    list = list.filter((v) => has(v.organization, o) || has(v.org, o) || has(v.shortOrg, o) || has(v.category, o));
  }
  if (category && category !== 'All') list = list.filter((v) => v.category === category);
  if (qualification && qualification !== 'All') list = list.filter((v) => v.qualification === qualification || v.qualifications?.minLevel === qualification);
  if (subject && subject !== 'All' && subject.trim()) {
    const s = subject.toLowerCase().trim();
    list = list.filter((v) => has(v.required_field, s) || anyHas(v.eligibleFields, s) || anyHas(v.qualifications?.fields, s));
  }
  if (job_level && job_level !== 'All' && job_level.trim()) {
    const l = job_level.toLowerCase().trim();
    list = list.filter((v) => has(v.job_level, l) || has(v.level, l));
  }
  if (deadline && deadline !== 'all') {
    // Dates are compared as YYYY-MM-DD in Nepal time (UTC+5:45): a notice is open through its last day.
    const iso = (t: number) => new Date(t + 345 * 60_000).toISOString().slice(0, 10);
    const now = Date.now();
    const today = iso(now);
    const in7 = iso(now + 7 * 86_400_000);
    const in30 = iso(now + 30 * 86_400_000);
    list = list.filter((v) => {
      const ds = String(v.application_deadline || v.deadline || '').slice(0, 10);
      const closed = v.status === 'expired' || (!!ds && ds < today);
      if (deadline === 'expired') return closed;
      if (closed) return false;
      if (deadline === 'week') return !!ds && ds <= in7;
      if (deadline === 'month') return !!ds && ds <= in30;
      return true; // 'active'
    });
  }
  if (status && status !== 'All' && status !== 'all') list = list.filter((v) => v.status === status);
  return list;
}
