// Shared helpers for the AI route group.
import type { Context } from 'hono';
import type { AppEnv, AuthUser, Env } from '../env';
import type { Vacancy } from '../../../src/types';
import { INITIAL_USER_PROFILE } from '../../../src/data/seedData';
import { isVacancyPubliclyVisible, normalizeVacancy } from '../../../src/utils/vacancyUtils';
import { cached } from './cache';
import { runQuery } from './firestore';

export const MAX_BODY_BYTES = 8 * 1024 * 1024;

/** Read a JSON body, enforcing the 8 MB cap. Returns `{res}` (a Response to return) on failure. */
export async function readBody(c: Context<AppEnv>): Promise<{ body: any; res?: undefined } | { res: Response; body?: undefined }> {
  const len = Number(c.req.header('content-length') || 0);
  if (len > MAX_BODY_BYTES) return { res: c.json({ error: 'Request body too large (max 8 MB).' }, 413) };
  let text: string;
  try { text = await c.req.text(); } catch { return { res: c.json({ error: 'Invalid request body.' }, 400) }; }
  if (text.length > MAX_BODY_BYTES) return { res: c.json({ error: 'Request body too large (max 8 MB).' }, 413) };
  if (!text.trim()) return { body: {} };
  try {
    const b = JSON.parse(text);
    return { body: b && typeof b === 'object' ? b : {} };
  } catch {
    return { res: c.json({ error: 'Invalid JSON body.' }, 400) };
  }
}

/** Candidate profile for the token user, merged over guest defaults exactly like the former Express server. */
export function profileFor(user: AuthUser): any {
  const base = {
    ...JSON.parse(JSON.stringify(INITIAL_USER_PROFILE)),
    name: '', email: '', phone: '', qualificationLevel: '', fieldOfStudy: '', province: '',
    age: 0, preferredCategories: [], resumeText: undefined,
  };
  return { ...base, ...(user.profile || {}), id: user.uid, email: user.email };
}

/**
 * Publicly visible vacancies (normalized), cached 60 s under `vacancies:ai-visible`.
 * Capped at 200 docs to keep CPU low. Invalidate with `invalidate(env, AI_VACANCY_KEY)`.
 */
export const AI_VACANCY_KEY = 'vacancies:ai-visible';
export async function visibleVacancies(env: Env): Promise<Vacancy[]> {
  return cached(env, AI_VACANCY_KEY, 60, async () => {
    const docs = await runQuery(env, { collection: 'vacancies', limit: 200 });
    return docs.map((d) => normalizeVacancy(d)).filter(isVacancyPubliclyVisible);
  });
}

/** Keys the public group may cache vacancy lists under; invalidated on publish (best effort). */
export const PUBLIC_VACANCY_KEYS = ['vacancies:list', 'vacancies:all', 'vacancies:published', 'vacancies:public', 'vacancies'];

export const safeId = (id: string) => /^[A-Za-z0-9_.\-]{1,200}$/.test(id) && id !== '.' && id !== '..';
