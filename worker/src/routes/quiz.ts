import type { Context } from 'hono';
import type { App, AppEnv, Env } from '../env';
import { requireAdmin, requireUser } from '../lib/auth';
import { cached, edgeCache, invalidate } from '../lib/cache';
import { aiDailyCap } from '../lib/ratelimit';
import { callGeminiJson } from '../lib/gemini';
import { inBackground } from '../lib/fcm';
import { pushNewExamProfile, pushNewQuizSet } from '../lib/push-triggers';
import {
  type Doc, batchWrite, countDocs, deleteDoc, getDoc, listDocs, runQuery, setDoc, updateDoc, wDelete, wSet,
} from '../lib/firestore';
import BANK_SETS_RAW from '../data/quizbank/sets.json';
import {
  aiExplain, evaluateSubjective, makeRes, personalizedPractice, type GeminiFn, type ShimRes,
} from '../lib/quiz-ai';

// ------------------------------------------------------------------ helpers
const TTL = 60;
const body = async (c: Context<AppEnv>): Promise<any> => {
  const b = await c.req.json().catch(() => ({}));
  return b && typeof b === 'object' ? b : {};
};
const gem = (env: Env): GeminiFn => (prompt, fallback, system) => callGeminiJson(env, prompt, undefined, fallback, system);
const send = (c: Context<AppEnv>, res: ShimRes) => c.json(res.payload ?? {}, res.statusCode as any);
const stamp = () => new Date().toISOString().replace('T', ' ').substring(0, 19);

/** Read up to `max` docs of a collection (paged). */
async function listAll(env: Env, collection: string, max = 1000): Promise<Doc[]> {
  const out: Doc[] = [];
  let token: string | undefined;
  do {
    const r = await listDocs(env, collection, 300, token);
    out.push(...r.docs);
    token = r.nextPageToken;
  } while (token && out.length < max);
  return out;
}

const newestFirst = (a: Doc, b: Doc) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
/** Old demo sets from the seed data: never shown on the site (real sets are added from the admin panel). */
const DEMO_SET_IDS = new Set(['quiz_set_001', 'quiz_set_002', 'quiz_set_003', 'quiz_set_004']);
const isDemoSet = (s: Doc) => DEMO_SET_IDS.has(String(s.id)) || s.isDemo === true || s.status === 'archived';
// ----- bundled question bank (built by scripts/build-quiz-bank.mjs; questions live in /qbank/<exam>.json)
const BANK_SETS = BANK_SETS_RAW as unknown as Doc[];
const BANK_BY_ID = new Map(BANK_SETS.map((s) => [String(s.id), s]));
const bankQuestionCache = new Map<string, Promise<Map<string, Doc>>>();
function bankQuestions(env: Env, exam: string): Promise<Map<string, Doc>> {
  let p = bankQuestionCache.get(exam);
  if (!p) {
    p = (async () => {
      if (!env.ASSETS) return new Map();
      const r = await env.ASSETS.fetch(new Request(`https://assets.local/qbank/${exam}.json`));
      if (!r.ok) return new Map();
      const list = (await r.json()) as Doc[];
      return new Map(list.map((q) => [String(q.id), q]));
    })();
    p.catch(() => bankQuestionCache.delete(exam));
    bankQuestionCache.set(exam, p);
  }
  return p;
}
const publicSet = ({ questionIds: _ids, ...rest }: Doc) => rest;
async function getSet(env: Env, id: string): Promise<Doc | null> {
  const b = BANK_BY_ID.get(id);
  return b ? publicSet(b) : getDoc(env, `quiz_sets/${id}`);
}
const loadSets = async (env: Env): Promise<Doc[]> => {
  const own = await cached(env, 'quiz:sets:v2', TTL, async () => (await listAll(env, 'quiz_sets', 300)).filter((s) => !isDemoSet(s)).sort(newestFirst), { swr: 86_400 });
  return [...own, ...BANK_SETS.map(publicSet)];
};
/** Light index of the question bank (used for per-set / per-category counts). */
const questionIndex = (env: Env) =>
  cached(env, 'quiz:qindex', TTL, async () =>
    (await listAll(env, 'quiz_questions', 2000)).map((q) => ({ quizSetId: q.quizSetId, category: q.category, topic: q.topic })), { swr: 86_400 });
const bustQuestions = async (env: Env) => { await invalidate(env, 'quiz:qindex'); await invalidate(env, 'quiz:categories'); };
const questionsOfSet = async (env: Env, setId: string): Promise<Doc[]> => {
  const b = BANK_BY_ID.get(setId);
  if (b) {
    const qs = await bankQuestions(env, String(b.bank));
    return (b.questionIds as string[]).map((id) => qs.get(id)).filter((q): q is Doc => !!q).map((q) => ({ ...q, quizSetId: setId }));
  }
  return runQuery(env, { collection: 'quiz_questions', where: [['quizSetId', '==', setId]], limit: 500 });
};
const bustLeaderboards = async (env: Env, setId: string) => {
  for (const k of [`quiz:lb:${setId}`, 'quiz:lb:all', `quiz:lbe:${setId}`, 'quiz:lbe:all']) await invalidate(env, k);
};

/** Fetch existing question docs by their `id` field (30 per `in` query). */
async function questionsByIds(env: Env, ids: string[]): Promise<Doc[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
  const rows = await Promise.all(chunks.map((ch) => runQuery(env, { collection: 'quiz_questions', where: [['id', 'in', ch]], limit: 30 })));
  return rows.flat();
}

/** Browser caching for the public quiz catalogue (the edge keeps it 10 min; admin writes purge it). */
const CATALOGUE_CC = 'public, max-age=60, stale-while-revalidate=600';

// ------------------------------------------------------------------ routes
export function registerQuiz(api: App, _root: App) {
  // ===== categories / exam profiles / sources =====
  api.get('/quiz-categories', edgeCache('quiz-categories', 600, CATALOGUE_CC), async (c) => {
    const list = await cached(c.env, 'quiz:categories', TTL, async () => {
      const [cats, idx] = await Promise.all([listAll(c.env, 'quiz_categories', 500), questionIndex(c.env)]);
      return cats.map((cat) => {
        const count = idx.filter((q) => q.category === cat.name || q.topic === cat.name).length;
        return { ...cat, questionCount: count || cat.questionCount || 0 };
      });
    });
    return c.json(list);
  });

  api.post('/quiz-categories', requireAdmin, async (c) => {
    const { name, nameNp, description, icon } = await body(c);
    if (!name) return c.json({ error: 'Category name is required' }, 400);
    const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newCat = {
      id: `cat_${Date.now()}`, name, nameNp: nameNp || name, slug, description: description || '',
      icon: icon || 'Award', questionCount: 0, isCustom: true,
    };
    await setDoc(c.env, `quiz_categories/${newCat.id}`, newCat);
    await invalidate(c.env, 'quiz:categories');
    return c.json(newCat, 201);
  });

  api.get('/exam-profiles', edgeCache('exam-profiles', 600, CATALOGUE_CC), async (c) =>
    c.json(await cached(c.env, 'quiz:exam-profiles', TTL, () => listAll(c.env, 'exam_profiles', 500), { swr: 86_400 })));

  api.post('/exam-profiles', requireAdmin, async (c) => {
    const b = await body(c);
    const newProfile = {
      id: `exam_${Date.now()}`,
      name: b.name || 'Custom Exam Profile',
      nameNp: b.nameNp || b.name || 'अनुकूलित परीक्षा ढाँचा',
      code: b.code || `EXAM-${Date.now().toString().slice(-4)}`,
      organization: b.organization || 'Government of Nepal / PSC',
      level: b.level || 'Officer & Assistant Level',
      defaultTimeMinutes: Number(b.defaultTimeMinutes) || 45,
      defaultNegativeMarkRate: Number(b.defaultNegativeMarkRate) || 0.20,
      syllabusOutline: Array.isArray(b.syllabusOutline) ? b.syllabusOutline : ['General Knowledge', 'Subjective Paper'],
      description: b.description || '',
    };
    await setDoc(c.env, `exam_profiles/${newProfile.id}`, newProfile);
    await invalidate(c.env, 'quiz:exam-profiles');
    inBackground(c, pushNewExamProfile(c.env, newProfile));
    return c.json(newProfile, 201);
  });

  api.get('/question-sources', requireAdmin, async (c) => {
    const list = await listAll(c.env, 'question_sources', 500);
    return c.json(list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || b.id.localeCompare(a.id)));
  });

  api.post('/question-sources', requireAdmin, async (c) => {
    const { title, type, sourceText, referenceCitation, addedBy } = await body(c);
    if (!title || !sourceText) return c.json({ error: 'Title and Source Text are required.' }, 400);
    const newSource = {
      id: `src_${Date.now()}`, title, type: type || 'act', sourceText,
      referenceCitation: referenceCitation || 'Official Gazette / Document Reference',
      addedBy: addedBy || c.var.user?.name || 'System Admin',
      createdAt: new Date().toISOString().split('T')[0],
    };
    await setDoc(c.env, `question_sources/${newSource.id}`, newSource);
    return c.json(newSource, 201);
  });

  api.delete('/question-sources/:id', requireAdmin, async (c) => {
    await deleteDoc(c.env, `question_sources/${c.req.param('id')}`);
    return c.json({ success: true, message: 'Question source removed.' });
  });

  // ===== question bank =====
  api.get('/quiz-bank', requireAdmin, async (c) => {
    const { subject, category, examProfile, status, difficulty, language, questionType, search } = c.req.query();
    let questions = await listAll(c.env, 'quiz_questions', 2000);
    const on = (v?: string) => !!v && v !== 'all';
    if (on(subject)) questions = questions.filter((q) => q.subject === subject || q.category === subject || q.topic === subject);
    if (on(category)) questions = questions.filter((q) => q.category === category || q.subject === category || q.topic === category);
    if (on(examProfile)) questions = questions.filter((q) => q.examProfile === examProfile);
    if (on(status)) questions = questions.filter((q) => q.status === status);
    if (on(difficulty)) questions = questions.filter((q) => q.difficulty === difficulty);
    if (on(language)) questions = questions.filter((q) => q.language === language || q.language === 'bilingual');
    if (on(questionType)) questions = questions.filter((q) => q.questionType === questionType);
    if (search && search.trim()) {
      const s = search.toLowerCase().trim();
      const has = (v: any) => typeof v === 'string' && v.toLowerCase().includes(s);
      questions = questions.filter((q) =>
        has(q.questionText) || has(q.question) || has(q.questionTextNp) || has(q.topic) || has(q.subject) ||
        has(q.source) || has(q.explanation) || has(q.syllabusReference));
    }
    return c.json(questions.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))));
  });

  api.post('/quiz-bank', requireAdmin, async (c) => {
    const q = await body(c);
    const qType = q.questionType || (Array.isArray(q.correctAnswers) ? 'multiple_select' : (q.isTrue !== undefined ? 'true_false' : 'multiple_choice'));
    const newQ = {
      id: `q_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      quizSetId: q.quizSetId || '',
      category: q.category || q.subject || 'General Knowledge',
      subject: q.subject || q.category || 'General Knowledge',
      examProfile: q.examProfile || 'PSC-SO-7',
      difficulty: q.difficulty || 'medium',
      language: q.language || 'bilingual',
      questionType: qType,
      question: q.question || q.questionText || '',
      questionText: q.questionText || q.question || '',
      questionTextNp: q.questionTextNp || q.question || q.questionText || '',
      options: Array.isArray(q.options) ? q.options : (qType === 'true_false' ? ['True', 'False'] : ['A', 'B', 'C', 'D']),
      optionsNp: Array.isArray(q.optionsNp) ? q.optionsNp : (qType === 'true_false' ? ['सही (True)', 'गलत (False)'] : q.options || ['क', 'ख', 'ग', 'घ']),
      correctOption: typeof q.correctOption === 'number' ? q.correctOption : 0,
      correctAnswers: Array.isArray(q.correctAnswers) ? q.correctAnswers : (typeof q.correctOption === 'number' ? [q.correctOption] : [0]),
      correct_answer: q.correct_answer ?? q.correctOption ?? q.correctAnswers ?? 0,
      isTrue: q.isTrue !== undefined ? Boolean(q.isTrue) : (q.correctOption === 0),
      explanation: q.explanation || 'Official explanation.',
      explanationNp: q.explanationNp || 'आधिकारिक व्याख्या।',
      mnemonicTip: q.mnemonicTip || '',
      syllabusReference: q.syllabusReference || 'SarkariSajha Grounded Question Bank',
      source: q.source || 'PSC Grounded Item Bank',
      topic: q.topic || q.subject || q.category || 'General Knowledge',
      status: q.status || 'published',
      aiValidation: q.aiValidation || { qualityScore: 95, isSingleCorrect: qType !== 'multiple_select', noDuplicates: true, explanationMatches: true, flags: [] },
      createdAt: stamp(),
      updatedAt: stamp(),
    };
    await setDoc(c.env, `quiz_questions/${newQ.id}`, newQ);
    await bustQuestions(c.env);
    return c.json(newQ, 201);
  });

  api.put('/quiz-bank/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const existing = await getDoc(c.env, `quiz_questions/${id}`);
    if (!existing) return c.json({ error: 'Question not found' }, 404);
    const update = await body(c);
    const merged = {
      ...existing,
      ...update,
      id,
      question: update.question || update.questionText || existing.question,
      questionText: update.questionText || update.question || existing.questionText,
      subject: update.subject || update.category || existing.subject,
      updatedAt: stamp(),
    };
    await setDoc(c.env, `quiz_questions/${id}`, merged);
    await bustQuestions(c.env);
    return c.json(merged);
  });

  api.delete('/quiz-bank/:id', requireAdmin, async (c) => {
    await deleteDoc(c.env, `quiz_questions/${c.req.param('id')}`);
    await bustQuestions(c.env);
    return c.json({ success: true, message: 'Question deleted successfully.' });
  });

  api.post('/quiz-bank/bulk-action', requireAdmin, async (c) => {
    const { action, questionIds, targetQuizSetId } = await body(c);
    if (!Array.isArray(questionIds) || questionIds.length === 0) return c.json({ error: 'No question IDs provided.' }, 400);
    const ids = questionIds.map(String);
    const statusFor: Record<string, string> = { approve: 'approved', publish: 'published', reject: 'rejected', draft: 'draft' };
    const now = new Date().toISOString();

    if (action === 'delete') {
      await batchWrite(c.env, ids.map((id) => wDelete(c.env, `quiz_questions/${id}`)));
    } else if (statusFor[action] || (action === 'assign-set' && targetQuizSetId)) {
      const patch: Record<string, any> = action === 'assign-set'
        ? { quizSetId: targetQuizSetId, status: 'published', updatedAt: now }
        : { status: statusFor[action], updatedAt: now };
      const existing = await questionsByIds(c.env, ids);
      await batchWrite(c.env, existing.map((q) => wSet(c.env, `quiz_questions/${q.id}`, patch, true)));
      if (action === 'assign-set') {
        const set = await getDoc(c.env, `quiz_sets/${targetQuizSetId}`);
        if (set) {
          const n = await countDocs(c.env, { collection: 'quiz_questions', where: [['quizSetId', '==', targetQuizSetId]] });
          await updateDoc(c.env, `quiz_sets/${targetQuizSetId}`, { totalQuestions: n });
          await invalidate(c.env, 'quiz:sets:v2');
        }
      }
    }
    await bustQuestions(c.env);
    return c.json({ success: true, updatedCount: ids.length });
  });

  api.post('/ai/personalized-practice', requireUser, aiDailyCap, async (c) => {
    const res = makeRes();
    await personalizedPractice({ body: await body(c) }, res, gem(c.env));
    return send(c, res);
  });

  // ===== quizzes =====
  api.get('/quizzes/daily', async (c) => {
    const sets = await loadSets(c.env);
    const today = new Date().toISOString().split('T')[0];
    const quizSet = sets.find((s) => s.isDailyQuiz && s.dailyDate === today) || sets.find((s) => s.isDailyQuiz) || sets[0];
    const questions = quizSet ? await questionsOfSet(c.env, quizSet.id) : [];
    return c.json({ quizSet, questions });
  });

  api.get('/quizzes', edgeCache('quizzes', 600, CATALOGUE_CC), async (c) => {
    const [sets, idx] = await Promise.all([loadSets(c.env), questionIndex(c.env)]);
    const counts = new Map<string, number>();
    for (const q of idx) counts.set(q.quizSetId, (counts.get(q.quizSetId) || 0) + 1);
    return c.json(sets.map((qs) => ({ ...qs, totalQuestions: counts.get(qs.id) || qs.totalQuestions })));
  });

  // Registered before /quizzes/:id.
  api.get('/quizzes/enhanced-leaderboard', async (c) => {
    const setId = c.req.query('setId');
    const scoped = !!setId && setId !== 'all';
    const list = await cached(c.env, `quiz:lbe:${scoped ? setId : 'all'}`, TTL, async () => {
      const rows = await runQuery(c.env, {
        collection: 'quiz_attempts',
        where: scoped ? [['quizSetId', '==', setId]] : undefined,
        orderBy: [['score', 'desc']],
        limit: 100,
      });
      return rows
        .filter((a) => a.source === 'server')
        .sort((a, b) => (b.score - a.score) || (a.timeTakenSeconds - b.timeTakenSeconds));
    });
    return c.json(list);
  });

  /** The signed-in user's own attempts, newest first (light: no per-question data). */
  api.get('/user/quiz-attempts', requireUser, async (c) => {
    const user = c.var.user!;
    const rows = await runQuery(c.env, { collection: 'quiz_attempts', where: [['userId', '==', user.uid]], limit: 1000 });
    const light = rows
      .filter((a) => a.source === 'server')
      .map(({ answers: _a, questionResults: _q, aiRecommendations: _r, userName: _n, ...rest }) => rest)
      .sort((a, b) => String(b.attemptedAt || '').localeCompare(String(a.attemptedAt || '')));
    return c.json(light);
  });

  api.post('/quizzes/submit', requireUser, async (c) => {
    const user = c.var.user!;
    const b = await body(c);
    const { quizSetId, timeTakenSeconds = 0, applyNegativeMarking = true, customNegativeMarkRate, customPassThreshold } = b;
    const answers: Record<string, any> = b.answers && typeof b.answers === 'object' && !Array.isArray(b.answers) ? b.answers : {};

    const quizSet = typeof quizSetId === 'string' && quizSetId ? await getSet(c.env, quizSetId) : null;
    if (!quizSet) return c.json({ error: 'Quiz set not found' }, 404);

    const questions = await questionsOfSet(c.env, quizSetId);
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    const subjectBreakdown: Record<string, any> = {};
    const topicBreakdown: Record<string, any> = {};
    const missedTopics: string[] = [];
    const questionResults: { id: string; selected: any; correct: any; status: 'correct' | 'wrong' | 'skipped'; subject: string; topic: string }[] = [];

    questions.forEach((q) => {
      // Bank questions: topic = subject (syllabus unit), syllabusReference = "Paper · Subject · Topic".
      const ref = String(q.syllabusReference || '').split(' · ');
      const subjKey = q.examProfile ? (q.topic || ref[1] || 'General') : (q.subject || q.category || 'General Knowledge');
      const topicKey = q.examProfile ? (ref[2] || q.topic || 'General') : (q.topic || q.subject || q.category || 'General Knowledge');
      if (!subjectBreakdown[subjKey]) subjectBreakdown[subjKey] = { total: 0, correct: 0, incorrect: 0, unattempted: 0, accuracy: 0, score: 0 };
      if (!topicBreakdown[topicKey]) topicBreakdown[topicKey] = { total: 0, correct: 0, incorrect: 0, unattempted: 0, accuracy: 0 };
      subjectBreakdown[subjKey].total++;
      topicBreakdown[topicKey].total++;

      const selected = answers[q.id];
      const qType = q.questionType || (Array.isArray(q.correctAnswers) ? 'multiple_select' : (q.isTrue !== undefined ? 'true_false' : 'multiple_choice'));
      let isCorrect = false;
      let isUnattempted = false;

      if (selected === undefined || selected === null || selected === -1 || (Array.isArray(selected) && selected.length === 0)) {
        isUnattempted = true;
      } else if (qType === 'multiple_select') {
        const expected: number[] = Array.isArray(q.correctAnswers) ? [...q.correctAnswers].sort() : (typeof q.correctOption === 'number' ? [q.correctOption] : [0]);
        const userSelected: number[] = Array.isArray(selected) ? [...selected].sort() : [Number(selected)];
        isCorrect = expected.length === userSelected.length && expected.every((val, i) => val === userSelected[i]);
      } else if (qType === 'true_false') {
        if (typeof selected === 'boolean') {
          const expectedBool = q.isTrue !== undefined ? q.isTrue : (q.correctOption === 0);
          isCorrect = selected === expectedBool;
        } else {
          const expectedIdx = q.correctOption !== undefined ? q.correctOption : (q.isTrue === false ? 1 : 0);
          isCorrect = Number(selected) === expectedIdx;
        }
      } else {
        const expectedIdx = typeof q.correctOption === 'number' ? q.correctOption : (typeof q.correct_answer === 'number' ? q.correct_answer : 0);
        isCorrect = Number(selected) === expectedIdx;
      }

      questionResults.push({
        id: String(q.id), selected: isUnattempted ? null : selected,
        correct: Array.isArray(q.correctAnswers) ? q.correctAnswers : (q.correctOption ?? null),
        status: isUnattempted ? 'skipped' : isCorrect ? 'correct' : 'wrong', subject: subjKey, topic: topicKey,
      });
      if (isUnattempted) {
        unattemptedCount++;
        subjectBreakdown[subjKey].unattempted++;
        topicBreakdown[topicKey].unattempted++;
      } else if (isCorrect) {
        correctCount++;
        subjectBreakdown[subjKey].correct++;
        subjectBreakdown[subjKey].score += 1;
        topicBreakdown[topicKey].correct++;
      } else {
        incorrectCount++;
        subjectBreakdown[subjKey].incorrect++;
        topicBreakdown[topicKey].incorrect++;
        if (!missedTopics.includes(topicKey)) missedTopics.push(topicKey);
      }
    });

    for (const item of [...Object.values(subjectBreakdown), ...Object.values(topicBreakdown)]) {
      const attempted = item.correct + item.incorrect;
      item.accuracy = attempted > 0 ? Math.round((item.correct / attempted) * 100) : 0;
    }

    // A set's own rate wins, including 0 (TSC / Police / NRB papers have no negative marking).
    const setRate = Number(customNegativeMarkRate ?? quizSet.negativeMarkRate);
    const negativeRate = applyNegativeMarking ? (Number.isFinite(setRate) && setRate >= 0 ? setRate : 0.20) : 0;
    const negativeMarksDeducted = Number((incorrectCount * negativeRate).toFixed(2));
    const rawScore = correctCount;
    const finalScore = Math.max(0, Number((rawScore - negativeMarksDeducted).toFixed(2)));
    const totalQuestions = questions.length || 1;
    const percentage = Math.round((finalScore / totalQuestions) * 100);
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const passThreshold = customPassThreshold !== undefined ? Number(customPassThreshold) : (quizSet.passingPercentage || 50);
    const passed = percentage >= passThreshold;

    const aiRecommendations: string[] = [];
    if (missedTopics.length > 0) aiRecommendations.push(`Prioritize revision in: ${missedTopics.slice(0, 3).join(', ')}.`);
    if (incorrectCount > 2 && applyNegativeMarking) {
      aiRecommendations.push(`Lok Sewa Strategy: ${negativeMarksDeducted} marks lost to negative penalties (${negativeRate * 100}% rate). Practice disciplined skipping on uncertain items.`);
    }
    if (percentage >= 80) aiRecommendations.push('Excellent mastery! Ready for competitive Section Officer / NaSu stage.');
    else if (percentage >= 50) aiRecommendations.push('Solid foundation. Focus on speed and precision on tricky constitutional provisions & dates.');
    else aiRecommendations.push('Recommend taking focused diagnostic drills on weakest topics before attempting full mock sets.');

    // Keep only answers for this set's questions (no arbitrary client keys in Firestore).
    const qIds = new Set(questions.map((q) => q.id));
    const storedAnswers: Record<string, any> = {};
    for (const [k, v] of Object.entries(answers)) if (qIds.has(k)) storedAnswers[k] = v;

    const attempt = {
      id: `att_${crypto.randomUUID()}`,
      quizSetId,
      quizTitle: quizSet.title,
      category: quizSet.category,
      subject: quizSet.subject || quizSet.category,
      // Where the set sits in the question bank (exam → paper → subject/topic), for progress views.
      quizTitleNp: quizSet.titleNp || '',
      examProfile: quizSet.examProfile || '',
      examName: quizSet.category || quizSet.examName || '',
      kind: quizSet.kind || '',
      group: quizSet.group || '',
      paperId: quizSet.paperId || '',
      paperName: quizSet.paperName || '',
      subjectName: quizSet.subjectName || '',
      topic: quizSet.topic || '',
      negativeMarkRate: negativeRate,
      timeLimitMinutes: Number(quizSet.timeLimitMinutes) || 0,
      client: b.client === 'app' ? 'app' : 'web',
      userId: user.uid,
      userName: user.name || (user.email || '').split('@')[0] || 'Candidate',
      source: 'server',
      score: finalScore,
      rawScore,
      correctCount,
      incorrectCount,
      unattemptedCount,
      skippedCount: unattemptedCount,
      negativeMarksDeducted,
      totalQuestions,
      percentage,
      accuracy,
      passed,
      passThreshold,
      timeTakenSeconds: Number(timeTakenSeconds) || 120,
      answers: storedAnswers,
      questionResults,
      subjectBreakdown,
      topicBreakdown,
      aiRecommendations,
      attemptedAt: new Date().toISOString(),
    };
    await setDoc(c.env, `quiz_attempts/${attempt.id}`, attempt);
    await bustLeaderboards(c.env, quizSetId);

    return c.json({
      attempt, questions, passed, passThreshold, accuracy, score: finalScore,
      correct: correctCount, incorrect: incorrectCount, skipped: unattemptedCount,
      timeTakenSeconds: attempt.timeTakenSeconds, subjectPerformance: subjectBreakdown, topicPerformance: topicBreakdown,
    });
  });

  api.post('/quizzes/ai-explain', requireUser, aiDailyCap, async (c) => {
    const res = makeRes();
    await aiExplain({ body: await body(c) }, res, gem(c.env));
    return send(c, res);
  });

  api.get('/quizzes/:id/leaderboard', async (c) => {
    const setId = c.req.param('id');
    const scoped = setId !== 'all';
    const list = await cached(c.env, `quiz:lb:${setId}`, TTL, async () => {
      // Needs composite index quiz_attempts(quizSetId ASC, percentage DESC) when scoped.
      const rows = await runQuery(c.env, {
        collection: 'quiz_attempts',
        where: scoped ? [['quizSetId', '==', setId]] : undefined,
        orderBy: [['percentage', 'desc']],
        limit: 50,
      });
      return rows
        .filter((a) => a.source === 'server')
        .sort((a, b) => (b.percentage - a.percentage) || (b.score - a.score) || (a.timeTakenSeconds - b.timeTakenSeconds));
    });
    return c.json(list);
  });

  api.get('/quizzes/:id', async (c) => {
    const quizSet = await getSet(c.env, c.req.param('id'));
    if (!quizSet || isDemoSet(quizSet)) return c.json({ error: 'Quiz set not found' }, 404);
    return c.json({ quizSet, questions: await questionsOfSet(c.env, quizSet.id) });
  });

  api.post('/admin/quizzes', requireAdmin, async (c) => {
    const b = await body(c);
    const { questions, isDailyQuiz = false, negativeMarkRate = 0.20, passingPercentage = 50 } = b;
    const newSet = {
      id: `quiz_set_${Date.now()}`,
      title: b.title || 'Lok Sewa Practice Model Set',
      titleNp: b.titleNp || b.title || 'लोक सेवा नमुना परीक्षा सेट',
      category: b.category || 'Lok Sewa / PSC',
      examProfile: b.examProfile || 'PSC-SO-7',
      level: b.level || 'Officer & Assistant Level',
      timeLimitMinutes: Number(b.timeLimitMinutes) || 15,
      totalQuestions: Array.isArray(questions) ? questions.length : 0,
      negativeMarkRate: Number(negativeMarkRate) || 0.20,
      passingPercentage: Number(passingPercentage) || 50,
      isDailyQuiz: Boolean(isDailyQuiz),
      dailyDate: b.dailyDate || (isDailyQuiz ? new Date().toISOString().split('T')[0] : undefined),
      description: b.description || '',
      descriptionNp: b.description || '',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    const writes = [wSet(c.env, `quiz_sets/${newSet.id}`, newSet)];
    if (Array.isArray(questions)) {
      questions.slice(0, 200).forEach((q: any, idx: number) => {
        const id = String(q.id || `q_${Date.now()}_${idx}`);
        writes.push(wSet(c.env, `quiz_questions/${id}`, {
          id,
          quizSetId: newSet.id,
          category: q.category || newSet.category,
          examProfile: q.examProfile || newSet.examProfile,
          difficulty: q.difficulty || 'medium',
          language: q.language || 'bilingual',
          questionText: q.questionText,
          questionTextNp: q.questionTextNp || q.questionText,
          options: q.options || ['A', 'B', 'C', 'D'],
          optionsNp: q.optionsNp || q.options || ['क', 'ख', 'ग', 'घ'],
          correctOption: Number(q.correctOption) || 0,
          explanation: q.explanation || 'Official key explanation.',
          explanationNp: q.explanationNp || 'आधिकारिक उत्तर कुञ्जी।',
          mnemonicTip: q.mnemonicTip || '',
          syllabusReference: q.syllabusReference || 'Official Exam Reference',
          topic: q.topic || newSet.category,
          status: 'published',
          aiValidation: q.aiValidation || { qualityScore: 98, isSingleCorrect: true, noDuplicates: true, explanationMatches: true, flags: [] },
        }));
      });
    }
    await batchWrite(c.env, writes);
    await invalidate(c.env, 'quiz:sets:v2');
    await bustQuestions(c.env);
    inBackground(c, pushNewQuizSet(c.env, newSet));
    return c.json({ success: true, quizSet: newSet }, 201);
  });

  // ===== subjective =====
  const loadSubjective = (env: Env) => cached(env, 'quiz:subjective', TTL, () => listAll(env, 'subjective_questions', 300));

  api.get('/subjective-questions', async (c) => {
    const { examProfile, subject } = c.req.query();
    let list = await loadSubjective(c.env);
    if (examProfile && examProfile !== 'all') list = list.filter((q) => String(q.examProfile || '').toLowerCase().includes(examProfile.toLowerCase()));
    if (subject && subject !== 'all') list = list.filter((q) => String(q.subject || '').toLowerCase().includes(subject.toLowerCase()));
    return c.json(list);
  });

  api.post('/subjective-evaluations/evaluate', requireUser, aiDailyCap, async (c) => {
    const user = c.var.user!;
    const res = makeRes();
    const evals: any[] = [];
    const questions = await loadSubjective(c.env);
    await evaluateSubjective({ body: await body(c) }, res, gem(c.env), {
      userId: user.uid,
      userName: user.name || (user.email || '').split('@')[0] || 'Candidate',
      subjectiveQuestionsStore: questions,
      subjectiveEvaluationsStore: evals,
    });
    if (evals[0]) await setDoc(c.env, `subjective_evaluations/${evals[0].id}`, evals[0]);
    return send(c, res);
  });
}
