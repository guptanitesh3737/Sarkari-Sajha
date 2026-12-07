import type { App } from '../env';
import type { ExtractedVacancyDocument, MatchResult, Vacancy } from '../../../src/types';
import { INITIAL_EXTRACTED_VACANCY_DOCUMENTS, SAMPLE_VACANCY_DOCUMENTS } from '../../../src/data/sampleVacancyDocuments';
import { generateVacancySlug, normalizeVacancy } from '../../../src/utils/vacancyUtils';
import { aiDailyCap } from '../lib/ratelimit';
import { requireAdmin, requireUser } from '../lib/auth';
import { callGeminiJson } from '../lib/gemini';
import { invalidate } from '../lib/cache';
import { countDocs, getDoc, listDocs, runQuery, setDoc } from '../lib/firestore';
import { runChat } from '../lib/ai-chat';
import { computeVacancyValidationReport } from '../lib/ai-validate';
import * as P from '../lib/ai-prompts';
import { AI_VACANCY_KEY, PUBLIC_VACANCY_KEYS, profileFor, readBody, safeId, visibleVacancies } from '../lib/ai-util';

const EXT = 'extracted_notices';
// Firestore docs are capped at 1 MiB: keep stored raw text well under that.
const MAX_STORED_RAW = 400_000;
const LEVELS: Record<string, number> = { 'SEE/SLC': 1, '+2 High School': 2, 'Bachelor Degree': 3, 'Master Degree': 4, 'MPhil/PhD': 5 };

const seedById = (id: string) => INITIAL_EXTRACTED_VACANCY_DOCUMENTS.find((d) => d.id === id) || null;
async function loadExtracted(env: any, id: string): Promise<ExtractedVacancyDocument | null> {
  if (!safeId(id)) return null;
  const d = await getDoc(env, `${EXT}/${id}`);
  return (d as any) || (seedById(id) as any);
}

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
  api.get('/ai-assistant/suggested-prompts', (c) => c.json({ prompts: P.SUGGESTED_PROMPTS }));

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

  // ---- admin: AI ingest / PDF notice parsing ----
  api.post('/vacancies/ai-ingest', requireAdmin, async (c) => {
    try {
      const b = await readBody(c);
      if (b.res) return b.res;
      const { rawNoticeText } = b.body;
      if (!rawNoticeText || typeof rawNoticeText !== 'string' || rawNoticeText.trim().length < 10) {
        return c.json({ error: 'Please provide raw vacancy notice text to extract.' }, 400);
      }
      if (rawNoticeText.length > 60000) {
        return c.json({ error: 'Payload exceeds maximum notice document length limit (60,000 characters).' }, 400);
      }
      const { prompt, fallbackFn } = P.ingest(rawNoticeText);
      const extracted = await callGeminiJson<any>(c.env, prompt, undefined, fallbackFn);
      return c.json({ success: true, extracted });
    } catch (err: any) {
      console.error('Error in ai-ingest:', err);
      return c.json({ error: 'Failed to process notice text.', details: err.message }, 500);
    }
  });

  api.post('/admin/parse-pdf-notice', requireAdmin, async (c) => {
    const b = await readBody(c);
    if (b.res) return b.res;
    const { noticeText } = b.body;
    if (!noticeText || typeof noticeText !== 'string' || noticeText.trim().length < 30) {
      return c.json({ error: 'Please provide the raw text or extracted content of the official PDF vacancy notice.' }, 400);
    }
    const { parsePrompt, fallbackParsed } = P.pdfNotice(noticeText);
    const parsedResult = await callGeminiJson<any>(
      c.env, parsePrompt, undefined, fallbackParsed,
      'You are an expert Nepal PSC and government PDF notice parsing system. Return purely a valid JSON object matching the requested fields.',
    );
    return c.json(parsedResult);
  });

  // ---- admin: extraction pipeline ----
  api.get('/admin/sample-vacancy-documents', requireAdmin, (c) => c.json(SAMPLE_VACANCY_DOCUMENTS));

  api.get('/admin/extracted-vacancies', requireAdmin, async (c) => {
    const { docs } = await listDocs(c.env, EXT, 200);
    const byId = new Map<string, any>();
    for (const d of INITIAL_EXTRACTED_VACANCY_DOCUMENTS) byId.set(d.id, d);
    for (const d of docs) byId.set(d.id, d); // stored docs override seeds
    let list = [...byId.values()].sort((a, b) => String(b.extractedAt || '').localeCompare(String(a.extractedAt || '')));
    const status = c.req.query('status');
    if (status && status !== 'all') list = list.filter((d) => String(d.status).toUpperCase() === status.toUpperCase());
    return c.json(list);
  });

  api.get('/admin/extracted-vacancies/:id', requireAdmin, async (c) => {
    const doc = await loadExtracted(c.env, c.req.param('id'));
    if (!doc) return c.json({ error: 'Extracted vacancy document not found.' }, 404);
    return c.json(doc);
  });

  api.post('/admin/extract-vacancy-document', requireAdmin, async (c) => {
    try {
      const b = await readBody(c);
      if (b.res) return b.res;
      const { documentText, fileName, fileSize, documentType, refinementInstruction } = b.body;
      if (!documentText || typeof documentText !== 'string' || documentText.trim().length < 30) {
        return c.json({ error: 'Please provide valid official vacancy notice document text (at least 30 characters).' }, 400);
      }
      const { prompt, fallbackFn } = P.extractDoc(documentText, typeof refinementInstruction === 'string' ? refinementInstruction : undefined);
      const extracted = await callGeminiJson<any>(
        c.env, prompt, undefined, fallbackFn,
        'You are an authoritative government recruitment document extractor. Extract structured parameters with strict factual grounding and verbatim citations. Never invent facts.',
      );
      const newId = `ext_doc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const validationReport = computeVacancyValidationReport(extracted);
      const newDoc: any = {
        id: newId,
        fileName: fileName || 'Uploaded_Notice_Document.pdf',
        fileSize: fileSize || '1.2 MB',
        documentType: documentType || 'pdf',
        rawDocumentText: documentText.slice(0, MAX_STORED_RAW),
        extractedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        status: 'PENDING_REVIEW',
        adminNotes: 'AI extraction completed. Awaiting administrative review and verification.',
        ...extracted,
        validationReport,
      };
      newDoc.id = newId;
      await setDoc(c.env, `${EXT}/${newId}`, newDoc);
      return c.json({ success: true, document: newDoc }, 201);
    } catch (err: any) {
      console.error('Error in extract-vacancy-document:', err);
      return c.json({ error: 'Failed to extract vacancy document.', details: err.message }, 500);
    }
  });

  api.put('/admin/extracted-vacancies/:id', requireAdmin, async (c) => {
    const current: any = await loadExtracted(c.env, c.req.param('id'));
    if (!current) return c.json({ error: 'Extracted vacancy document not found.' }, 404);
    const b = await readBody(c);
    if (b.res) return b.res;
    const updated: any = { ...current, ...b.body, id: current.id, extractedAt: current.extractedAt };
    updated.validationReport = computeVacancyValidationReport(updated);
    await setDoc(c.env, `${EXT}/${current.id}`, updated);
    return c.json({ success: true, document: updated });
  });

  api.post('/admin/extracted-vacancies/:id/regenerate', requireAdmin, async (c) => {
    try {
      const current: any = await loadExtracted(c.env, c.req.param('id'));
      const b = await readBody(c);
      if (b.res) return b.res;
      const refinementInstruction = typeof b.body.refinementInstruction === 'string' ? b.body.refinementInstruction : undefined;
      if (!current || !current.rawDocumentText) {
        return c.json({ error: 'Document record or raw document text not found for re-extraction.' }, 404);
      }
      const prompt = P.regenPrompt(current.rawDocumentText, refinementInstruction);
      const reExtracted = await callGeminiJson<any>(
        c.env, prompt, undefined, () => current,
        'You are an authoritative government recruitment document extractor. Extract structured parameters with strict factual grounding.',
      );
      const validationReport = computeVacancyValidationReport(reExtracted);
      const updatedDoc: any = {
        ...current,
        ...reExtracted,
        id: current.id,
        status: 'PENDING_REVIEW',
        adminNotes: `Re-extracted with instruction: "${refinementInstruction || 'Standard re-extraction'}"`,
        validationReport,
      };
      await setDoc(c.env, `${EXT}/${current.id}`, updatedDoc);
      return c.json({ success: true, document: updatedDoc });
    } catch (err: any) {
      console.error('Error in regenerate extraction:', err);
      return c.json({ error: 'Failed to re-extract vacancy document.', details: err.message }, 500);
    }
  });

  api.post('/admin/extracted-vacancies/:id/publish', requireAdmin, async (c) => {
    const doc: any = await loadExtracted(c.env, c.req.param('id'));
    if (!doc) return c.json({ error: 'Extracted vacancy document not found.' }, 404);
    const b = await readBody(c);
    if (b.res) return b.res;
    const verified_by = b.body.verified_by;
    const todayStr = new Date().toISOString().split('T')[0];
    const newVacancyId = `vac_ext_${Date.now()}`;
    const title = doc.position?.value ? `${doc.position.value} (${doc.organization?.value || 'Government of Nepal'})` : 'Official Government Vacancy';
    const titleNp = doc.positionNp?.value ? `${doc.positionNp.value} - ${doc.organizationNp?.value || 'नेपाल सरकार'}` : 'सरकारी पदपूर्ति विज्ञापन';
    const liveVacancy: Vacancy = normalizeVacancy({
      id: newVacancyId,
      slug: generateVacancySlug(title, newVacancyId),
      title,
      titleNp,
      org: doc.organization?.value || 'Government Recruitment Board of Nepal',
      shortOrg: doc.shortOrg?.value || 'Lok Sewa Aayog',
      category: doc.category?.value || 'Lok Sewa (PSC)',
      province: doc.province?.value || 'All Nepal',
      level: doc.level?.value || 'Officer / Assistant Level',
      posts: doc.numberOfPosts?.value || 1,
      quotaBreakdown: doc.quotaBreakdown?.value || {
        open: doc.numberOfPosts?.value || 1,
        female: 0,
        janajati: 0,
        madhesi: 0,
        dalit: 0,
        apanga: 0,
        pichhadiye: 0
      },
      fee: doc.fee?.value?.singleFee || 1000,
      singleFeeDeadline: doc.applicationDates?.value?.singleFeeDeadline || doc.deadline?.value || todayStr,
      doubleFeeDeadline: doc.applicationDates?.value?.doubleFeeDeadline || todayStr,
      deadline: doc.deadline?.value || doc.applicationDates?.value?.singleFeeDeadline || todayStr,
      examDate: doc.examDate?.value || '',
      minQualification: doc.qualificationLevel?.value || 'Bachelor Degree',
      eligibleFields: doc.requiredField?.value || ['General Administration', 'Relevant Disciplines'],
      ageLimits: {
        min: doc.age?.value?.minAge || 18,
        maxMale: doc.age?.value?.maxAgeMale || 35,
        maxFemale: doc.age?.value?.maxAgeFemaleDisabled || 40
      },
      applyUrl: doc.applyUrl?.value || 'https://psconline.psc.gov.np',
      officialNoticeUrl: doc.applyUrl?.value || 'https://psconline.psc.gov.np',
      noticeNumber: doc.noticeNumber?.value || 'वि.नं. ०८१-८२',
      description: doc.description?.value || `Official competitive examination notice published by ${doc.organization?.value}.`,
      status: 'published',
      verified_by: verified_by || 'Administrative Officer',
      verified_at: todayStr,
      published_at: todayStr,
      qualifications: {
        minLevel: doc.qualificationLevel?.value || 'Bachelor Degree',
        fields: doc.requiredField?.value || ['All Recognized Disciplines'],
        minAge: doc.age?.value?.minAge || 18,
        maxAge: doc.age?.value?.maxAgeMale || 35
      },
      syllabusPoints: [
        'General Knowledge & Contemporary Affairs (सामान्य ज्ञान)',
        'Governance, Legal System & Public Administration (शासन प्रणाली तथा कानुन)',
        'Service Related Subjective Technical / Administrative Paper (सेवा सम्बन्धी विषयगत पत्र)'
      ],
      createdAt: todayStr,
      updatedAt: todayStr
    });
    await setDoc(c.env, `vacancies/${newVacancyId}`, liveVacancy as any);
    const published = { ...doc, status: 'PUBLISHED', adminNotes: `Published to live vacancy directory on ${todayStr} as ID ${newVacancyId}.` };
    await setDoc(c.env, `${EXT}/${doc.id}`, published);
    await Promise.all([AI_VACANCY_KEY, ...PUBLIC_VACANCY_KEYS].map((k) => invalidate(c.env, k)));
    return c.json({
      success: true,
      message: 'Extracted vacancy successfully verified, approved, and published to live candidate directory.',
      vacancy: liveVacancy,
      document: published,
    });
  });
}

async function getKnowledge(env: any) {
  try {
    const docs = await runQuery(env, { collection: 'ai_knowledge', limit: 5 });
    return docs as any[];
  } catch { return []; }
}
