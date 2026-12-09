#!/usr/bin/env node
/**
 * Builds the bundled quiz bank from docs/quiz-prompts/answers/<examId>.jsonl
 * (questions made with docs/quiz-prompts/ONE-PROMPT.md).
 *
 * Output:
 *  - public/qbank/<examId>.json      questions of one exam (served as a static asset, read by the Worker)
 *  - worker/src/data/quizbank/sets.json   light metadata of every generated quiz set
 *
 * Per exam it makes:
 *  - Mock tests that follow the real objective paper (question count, time, marks-weighted units)
 *  - Subject practice: every paper's questions in sets of 25
 *  - Topic practice: one set per syllabus unit
 * Options are shuffled deterministically (ChatGPT puts most answers at B).
 * Run: node scripts/build-quiz-bank.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const answersDir = path.join(root, 'docs/quiz-prompts/answers');
const sylDir = path.join(root, 'worker/src/data/syllabus');
const outPublic = path.join(root, 'public/qbank');
const outSets = path.join(root, 'worker/src/data/quizbank');
fs.mkdirSync(outPublic, { recursive: true });
fs.mkdirSync(outSets, { recursive: true });

const idxSrc = fs.readFileSync(path.join(sylDir, 'index.ts'), 'utf8');
const grab = (name) => JSON.parse(idxSrc.split(`const ${name}: Record<`)[1].split('= ')[1].split(';\n')[0]);
const SLUG = grab('SLUG'), RANK = grab('RANK'), SHORT = grab('SHORT');

const syllabi = {};
for (const f of fs.readdirSync(sylDir).filter((f) => f.startsWith('syl_') && f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(sylDir, f), 'utf8'));
  syllabi[SLUG[d.id]] = d;
}

const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');
/** Seeded PRNG (mulberry32) so builds are reproducible. */
function rng(seedStr) {
  let a = parseInt(hash(seedStr).slice(0, 8), 16);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ORDER_BOUND = /all of the above|none of the above|both|neither|only (a|b|i|ii)|\b(a|b) and (b|c)\b|सबै|माथिका|दुवै|कुनै पनि होइन/i;
const ROMAN = (name) => (name.split(':')[0] || name).trim();

const allSets = [];
const counts = {};
const filesByExam = {};
for (const f of fs.readdirSync(answersDir).filter((f) => f.endsWith('.jsonl'))) {
  const ex = f.replace(/(-pyq)?\.jsonl$/, '');
  (filesByExam[ex] ||= []).push(f);
}
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
for (const [exam, files] of Object.entries(filesByExam)) {
  const syl = syllabi[exam];
  if (!syl) { console.warn(`skip ${files.join(', ')}: no syllabus for "${exam}"`); continue; }
  // PYQ files first so a real past-paper copy wins over a model duplicate
  const rows = new Map();
  for (const file of files.sort((a, b) => Number(b.includes('-pyq')) - Number(a.includes('-pyq')))) {
    for (const line of fs.readFileSync(path.join(answersDir, file), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let o; try { o = JSON.parse(line); } catch { continue; }
      if (!o.q || !Array.isArray(o.options) || o.options.length !== 4 || !Array.isArray(o.optionsNp) || o.optionsNp.length !== 4) continue;
      if (!Number.isInteger(o.answer) || o.answer < 0 || o.answer > 3) continue;
      const k = norm(o.q);
      if (!rows.has(k)) rows.set(k, o);
    }
  }
  const [shortName, shortNameNp] = SHORT[syl.id] || [syl.name, syl.nameNp];
  const unitInfo = {};
  for (const p of syl.papers) for (const c of p.chapters || []) unitInfo[`${exam}:${p.id}:${c.id}`] = { paper: p, unit: c };

  const questions = [];
  for (const o of rows.values()) {
    const info = unitInfo[o.unitId];
    if (!info) continue;
    const id = `qb-${exam}-${hash(o.q).slice(0, 10)}`;
    let options = o.options, optionsNp = o.optionsNp, answer = o.answer;
    if (![...options, ...optionsNp].some((x) => ORDER_BOUND.test(x))) {
      const perm = shuffle([0, 1, 2, 3], rng(id));
      options = perm.map((i) => o.options[i]);
      optionsNp = perm.map((i) => o.optionsNp[i]);
      answer = perm.indexOf(o.answer);
    }
    questions.push({
      id, unitId: o.unitId, paperId: info.paper.id,
      category: shortName, examProfile: exam,
      subject: ROMAN(info.paper.name), topic: info.unit.title,
      difficulty: o.difficulty, questionType: 'multiple_choice', language: 'bilingual',
      questionText: o.q, questionTextNp: o.qNp, options, optionsNp, correctOption: answer,
      explanation: o.explanation, explanationNp: o.explanationNp,
      source: o.origin === 'past_paper' ? o.source : '', sourceUrl: o.sourceUrl || '', origin: o.origin, asOf: o.asOf || '',
      pyq: o.origin === 'past_paper' && /20\d\d/.test(o.source || ''),
      year: o.origin === 'past_paper' ? ((o.source || '').match(/20\d\d/) || [''])[0] : '',
      syllabusReference: `${ROMAN(info.paper.name)} · ${info.unit.title}`, status: 'published',
    });
  }
  fs.writeFileSync(path.join(outPublic, `${exam}.json`), JSON.stringify(questions));
  counts[exam] = questions.length;

  const rank = RANK[syl.id] || 99;
  const base = {
    category: shortName, categoryNp: shortNameNp, examProfile: exam, examRank: rank, bank: exam, status: 'active',
    examName: syl.name, examNameNp: syl.nameNp, examOrg: syl.organization, examLevel: syl.level || '',
    negativeMarkRate: syl.organization?.includes('Public Service') ? 0.2 : 0, passingPercentage: 40,
    randomizeOptions: false, createdAt: '2026-12-10T00:00:00.000Z',
  };
const paperMeta = (p) => p ? { paperId: p.id, paperName: p.name, paperNameNp: p.nameNp || p.name, paperType: p.paperType || '', paperOrder: syl.papers.indexOf(p) } : { paperId: 'all', paperName: 'Full syllabus', paperNameNp: 'पूरा पाठ्यक्रम', paperType: 'objective_mcq', paperOrder: -1 };
  const sets = [];
  const byUnit = (uid) => questions.filter((q) => q.unitId === uid);

  // 1) Mock tests (objective papers; or a general mock when the exam has none)
  const objective = syl.papers.filter((p) => p.paperType === 'objective_mcq' && p.chapters?.length);
  const mockPapers = objective.length ? objective : [null];
  for (const p of mockPapers) {
    const units = p ? p.chapters.map((c) => `${exam}:${p.id}:${c.id}`) : Object.keys(unitInfo);
    const pool = units.flatMap(byUnit);
    const n = Math.min(p ? Number((p.questionPattern || '').match(/(\d+)\s*MCQ/i)?.[1] || 50) : 50, pool.length);
    const weights = units.map((u) => unitInfo[u].unit.weightageMarks || 1);
    const wsum = weights.reduce((a, b) => a + b, 0);
    const mocks = Math.max(1, Math.min(5, Math.floor(pool.length / n)));
    const used = new Set();
    for (let m = 1; m <= mocks; m++) {
      const r = rng(`${exam}-${p?.id}-mock-${m}`);
      const pick = [];
      units.forEach((u, i) => {
        const want = Math.round((n * weights[i]) / wsum);
        const avail = shuffle(byUnit(u), r);
        const fresh = avail.filter((q) => !used.has(q.id));
        pick.push(...[...fresh, ...avail.filter((q) => used.has(q.id))].slice(0, want));
      });
      const rest = shuffle(pool.filter((q) => !pick.includes(q)), r);
      while (pick.length < n && rest.length) pick.push(rest.shift());
      const ids = shuffle(pick.slice(0, n), r).map((q) => q.id);
      ids.forEach((id) => used.add(id));
      const pName = p ? ROMAN(p.name) : 'Full syllabus';
      sets.push({ ...base, ...paperMeta(p), id: `qb-${exam}-mock-${p?.id || 'all'}-${m}`, kind: 'mock', order: m,
        title: `${shortName} Mock Test ${m}${objective.length > 1 ? ` (${pName})` : ''}`,
        titleNp: `${shortNameNp} नमुना परीक्षा ${m}`,
        level: 'Mock test', subject: pName,
        timeLimitMinutes: p?.timeDurationMinutes || 60, randomizeQuestions: false,
        description: `Full-length practice in the real exam pattern: ${ids.length} questions, weighted by syllabus marks.`,
        descriptionNp: `वास्तविक परीक्षा ढाँचामा पूर्ण अभ्यास: ${ids.length} प्रश्न।`, questionIds: ids });
    }
  }
  // 2) Subject practice: each paper in sets of 25
  syl.papers.forEach((p) => {
    const pool = shuffle(questions.filter((q) => q.paperId === p.id), rng(`${exam}-${p.id}-subject`));
    if (pool.length < 10) return;
    const k = Math.ceil(pool.length / 25);
    for (let i = 0; i < k; i++) {
      const ids = pool.slice(i * 25, (i + 1) * 25).map((q) => q.id);
      if (ids.length < 10) { sets[sets.length - 1].questionIds.push(...ids); continue; }
      sets.push({ ...base, ...paperMeta(p), id: `qb-${exam}-sub-${p.id}-${i + 1}`, kind: 'subject', order: 100 + i,
        title: `${shortName} · ${ROMAN(p.name)} · Set ${i + 1}`, titleNp: `${shortNameNp} · ${p.nameNp ? ROMAN(p.nameNp) : ROMAN(p.name)} · सेट ${i + 1}`,
        level: ROMAN(p.name), subject: ROMAN(p.name),
        timeLimitMinutes: Math.max(10, Math.round(ids.length * 0.9)), randomizeQuestions: true,
        description: `Mixed questions from ${p.name}.`, descriptionNp: `${p.nameNp || p.name} बाट मिश्रित प्रश्न।`, questionIds: ids });
    }
  });
  // 3) Topic practice: one set per unit
  let t = 0;
  for (const [uid, { paper, unit }] of Object.entries(unitInfo)) {
    const ids = byUnit(uid).map((q) => q.id);
    if (!ids.length) continue;
    sets.push({ ...base, ...paperMeta(paper), id: `qb-${exam}-unit-${uid.split(':').slice(1).join('-')}`, kind: 'topic', order: 200 + t++,
      title: `${shortName} · ${unit.title}`, titleNp: `${shortNameNp} · ${unit.titleNp || unit.title}`,
      level: ROMAN(paper.name), subject: ROMAN(paper.name), topic: unit.title,
      timeLimitMinutes: Math.max(10, Math.round(ids.length * 0.9)), randomizeQuestions: true,
      description: `All questions on "${unit.title}".`, descriptionNp: `"${unit.titleNp || unit.title}" का सबै प्रश्न।`, questionIds: ids });
  }
  // 4) Previous-year questions (real past papers with a year), topic-wise when a unit has 5+, else per paper
  let y = 0;
  for (const p of syl.papers) {
    const leftover = [];
    for (const c of p.chapters || []) {
      const uid = `${exam}:${p.id}:${c.id}`;
      const pyq = byUnit(uid).filter((q) => q.pyq).sort((a, b) => b.year.localeCompare(a.year));
      if (pyq.length >= 5) {
        sets.push({ ...base, ...paperMeta(p), id: `qb-${exam}-pyq-${p.id}-${c.id}`, kind: 'pyq', order: 50 + y++,
          title: `${shortName} PYQ · ${c.title}`, titleNp: `${shortNameNp} विगतका प्रश्न · ${c.titleNp || c.title}`,
          level: 'Past papers', subject: ROMAN(p.name), topic: c.title,
          timeLimitMinutes: Math.max(5, Math.round(pyq.length * 0.9)), randomizeQuestions: false,
          description: `Questions actually asked in past ${shortName} exams on "${c.title}", newest first.`,
          descriptionNp: `"${c.titleNp || c.title}" मा विगतका परीक्षामा सोधिएका प्रश्न।`, questionIds: pyq.map((q) => q.id) });
      } else leftover.push(...pyq);
    }
    if (leftover.length >= 3) {
      sets.push({ ...base, ...paperMeta(p), id: `qb-${exam}-pyq-${p.id}-mixed`, kind: 'pyq', order: 90 + y++,
        title: `${shortName} PYQ · ${ROMAN(p.name)} (mixed topics)`, titleNp: `${shortNameNp} विगतका प्रश्न · ${p.nameNp ? ROMAN(p.nameNp) : ROMAN(p.name)}`,
        level: 'Past papers', subject: ROMAN(p.name),
        timeLimitMinutes: Math.max(5, Math.round(leftover.length * 0.9)), randomizeQuestions: false,
        description: `Questions actually asked in past ${shortName} exams, newest first.`,
        descriptionNp: 'विगतका परीक्षामा सोधिएका प्रश्न।', questionIds: leftover.sort((a, b) => b.year.localeCompare(a.year)).map((q) => q.id) });
    }
  }
  for (const s of sets) s.totalQuestions = s.questionIds.length;
  allSets.push(...sets);
  console.log(`${exam}: ${questions.length} questions, ${sets.filter((s) => s.kind === 'mock').length} mocks, ${sets.filter((s) => s.kind === 'subject').length} subject sets, ${sets.filter((s) => s.kind === 'topic').length} topic sets, ${sets.filter((s) => s.kind === 'pyq').length} PYQ sets`);
}
allSets.sort((a, b) => a.examRank - b.examRank || a.order - b.order);
fs.writeFileSync(path.join(outSets, 'sets.json'), JSON.stringify(allSets));
console.log(`total sets ${allSets.length}`);
