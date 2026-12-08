import type { App } from '../env';
import type { MatchResult } from '../../../src/types';
import { normalizeVacancy } from '../../../src/utils/vacancyUtils';
import { aiDailyCap } from '../lib/ratelimit';
import { requireUser } from '../lib/auth';
import { callGeminiJson } from '../lib/gemini';
import { countDocs, getDoc, runQuery, setDoc } from '../lib/firestore';
import { runChat } from '../lib/ai-chat';
import * as P from '../lib/ai-prompts';
import { profileFor, readBody, safeId, visibleVacancies } from '../lib/ai-util';

const LEVELS: Record<string, number> = { 'SEE/SLC': 1, '+2 High School': 2, 'Bachelor Degree': 3, 'Master Degree': 4, 'MPhil/PhD': 5 };

export function registerAi(api: App, _root: App) {
  const userAi = [requireUser, aiDailyCap] as const;

  // ---- resume parsing ----
  api.post('/parse-resume', ...userAi, async (c) => {
    try {
      const b = await readBody(c);
      if (b.res) return b.res;
      const { resumeText } = b.body;
      if (!resumeText || typeof resumeText !== 'string' || resumeText.trim().length < 10) {
        return c.json({ error: 'Please provide valid resume or bio text.' }, 400);
      }
      const user = c.var.user!;
      const { prompt, fallbackFn } = P.resume(resumeText);
      const parsed: any = await callGeminiJson<any>(c.env, prompt, undefined, fallbackFn);
      const profile = profileFor(user);
      const patch: Record<string, unknown> = {};
      if (parsed.qualificationLevel) patch.qualificationLevel = parsed.qualificationLevel;
      if (parsed.fieldOfStudy) patch.fieldOfStudy = parsed.fieldOfStudy;
      if (parsed.province) patch.province = parsed.province;
      if (typeof parsed.age === 'number') patch.age = parsed.age;
      if (Array.isArray(parsed.preferredCategories) && parsed.preferredCategories.length > 0) patch.preferredCategories = parsed.preferredCategories;
      patch.resumeText = resumeText.slice(0, 200_000);
      Object.assign(profile, patch);
      await setDoc(c.env, `users/${user.uid}`, { ...patch, updatedAt: new Date().toISOString() }, { merge: true });
      return c.json({ success: true, profile, parsedSummary: parsed.summary });
    } catch (err: any) {
      console.error('Error in parse-resume:', err);
      return c.json({ error: 'Failed to parse resume.', details: err.message }, 500);
    }
  });

  // ---- AI matching ----
  api.post('/match', ...userAi, async (c) => {
    try {
      const b = await readBody(c);
      if (b.res) return b.res;
      const vacancyId = b.body.vacancyId;
      const raw = typeof vacancyId === 'string' && safeId(vacancyId) ? await getDoc(c.env, `vacancies/${vacancyId}`) : null;
      if (!raw) return c.json({ error: 'Target vacancy not found' }, 404);
      const targetVacancy: any = { ...normalizeVacancy(raw), id: raw.id };
      const p = profileFor(c.var.user!);
      p.preferredCategories = Array.isArray(p.preferredCategories) ? p.preferredCategories : [];
      const q = targetVacancy.qualifications;
      const qualificationMatch = (LEVELS[p.qualificationLevel] || 1) >= (LEVELS[q.minLevel] || 1);
      const provinceMatch = targetVacancy.province === 'All Nepal' || targetVacancy.province === p.province;
      const ageMatch = p.age >= q.minAge && p.age <= q.maxAge;
      let score = 0;
      if (qualificationMatch) score += 40;
      if (provinceMatch) score += 30;
      if (ageMatch) score += 20;
      if (p.preferredCategories.includes(targetVacancy.category)) score += 10;

      const { prompt, fallbackFn } = P.match(p, targetVacancy, score, qualificationMatch, provinceMatch, ageMatch);
      const aiParsed: any = await callGeminiJson<any>(c.env, prompt, undefined, fallbackFn);
      const result: MatchResult = {
        vacancyId: targetVacancy.id,
        matchScore: Math.min(100, Math.max(0, typeof aiParsed.matchScore === 'number' ? aiParsed.matchScore : score)),
        qualificationMatch,
        provinceMatch,
        ageMatch,
        aiRecommendationRationale: aiParsed.aiRecommendationRationale || 'You meet the primary criteria for this post.',
        strengths: Array.isArray(aiParsed.strengths) && aiParsed.strengths.length > 0 ? aiParsed.strengths : (qualificationMatch ? ['Educational eligibility met'] : []),
        missingCriteria: Array.isArray(aiParsed.missingCriteria) && aiParsed.missingCriteria.length > 0 ? aiParsed.missingCriteria : (!qualificationMatch ? ['Qualification level below requirement'] : []),
      };
      return c.json(result);
    } catch (err: any) {
      console.error('Error in AI matching:', err);
      return c.json({ error: 'Failed to compute AI job match.', details: err.message }, 500);
    }
  });

  // ---- AI career assistant ----

  api.post('/ai-assistant/chat', ...userAi, async (c) => {
    const b = await readBody(c);
    if (b.res) return b.res;
    const user = c.var.user!;
    const [vacancies, knowledge, attemptsCount] = await Promise.all([
      visibleVacancies(c.env),
      getKnowledge(c.env),
      countDocs(c.env, { collection: 'quiz_attempts', where: [['userId', '==', user.uid]] }).catch(() => 0),
    ]);
    const data = await runChat({ env: c.env, body: b.body, profile: profileFor(user), vacancies, attemptsCount, knowledge });
    return c.json({ success: true, data });
  });
}

async function getKnowledge(env: any) {
  try {
    const docs = await runQuery(env, { collection: 'ai_knowledge', limit: 5 });
    return docs as any[];
  } catch { return []; }
}
