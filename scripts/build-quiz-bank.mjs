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
 *  - Previous year papers: one set per real exam sitting (from each PYQ's `source`)
 *  - Subject practice: one subject (= syllabus unit) per set, named, in sets of ~25
 *  - Topic practice: syllabus topics inside each subject (5+ questions), grouped by subject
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
/** Display name without syllabus numbering: "Part II - 1. Computer Fundamentals" → "Computer Fundamentals", "1.1 Geography (6 questions)" → "Geography". */
const clean = (t = '') => {
  let x = String(t).trim();
  // leading labels, possibly chained: "Part I, Section A:", "Unit 3:", "Section D(ii):", "खण्ड 'घ' (अ):", "भाग (A):"
  for (let i = 0; i < 3; i++) x = x.replace(/^(part|section|paper|unit|खण्ड|भाग|इकाई|पत्र)[^:：]{0,16}[:：]\s*/i, '').replace(/^(part|section|भाग|खण्ड)\s+[ivx\d०-९]+\s*[-–]\s*/i, '');
  x = x.replace(/^[\d०-९]+(\.[\d०-९]+)*\.?\s+/, '');                                          // "1.1 Geography"
  x = x.replace(/\s*\((\d+|[०-९]+)\s*(questions?|marks?|प्रश्न|अङ्क)\)\s*$/i, '');              // "(6 questions)"
  x = x.replace(/\s*\((MCQ|objective|वस्तुगत)\)\s*$/i, '');                                    // "(MCQ)"
  if (/[ऀ-ॿ]/.test(x)) x = x.replace(/\s*\([A-Za-z][a-z][A-Za-z/&,.'\- ]*\)\s*$/, ''); // Nepali name + "(English Name)"
  return x.trim() || String(t);
};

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
      subject: ROMAN(info.paper.name), topic: clean(info.unit.title),
      difficulty: o.difficulty, questionType: 'multiple_choice', language: 'bilingual',
      questionText: o.q, questionTextNp: o.qNp, options, optionsNp, correctOption: answer,
      explanation: o.explanation, explanationNp: o.explanationNp,
      source: o.origin === 'past_paper' ? o.source : '', sourceUrl: o.sourceUrl || '', origin: o.origin, asOf: o.asOf || '',
      pyq: o.origin === 'past_paper' && /20\d\d/.test(o.source || ''),
      year: o.origin === 'past_paper' ? ((o.source || '').match(/20\d\d/) || [''])[0] : '',
      syllabusReference: `${ROMAN(info.paper.name)} · ${clean(info.unit.title)}${o.topic && o.topic !== info.unit.title ? ` · ${clean(o.topic)}` : ''}`, status: 'published',
      fineTopic: o.topic || '',
    });
  }
  fs.writeFileSync(path.join(outPublic, `${exam}.json`), JSON.stringify(questions.map(({ fineTopic: _t, ...q }) => q)));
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
  const subjMeta = (unit) => ({ subjectName: clean(unit.title), subjectNameNp: clean(unit.titleNp || unit.title) });
  const yearsOf = (qs) => { const ys = qs.map((q) => q.year).filter(Boolean).sort(); return ys.length ? { yearFrom: ys[0], yearTo: ys[ys.length - 1] } : {}; };
  const minutesFor = (n) => Math.max(5, Math.round(n * 0.9));

  // 2) Previous year papers: one set per real exam sitting (from the `source` label), newest first
  const paperKey = (src) => src.replace(/,?\s*Q\d+\)?$/i, (m) => (m.includes(')') ? ')' : '')).replace(/\s*\(\s*\)$/, '').trim();
  const bySitting = new Map();
  for (const q of questions.filter((q) => q.pyq)) {
    const k = paperKey(q.source);
    bySitting.set(k, [...(bySitting.get(k) || []), q]);
  }
  const sittings = [...bySitting.entries()].filter(([, qs]) => qs.length >= 10);
  const inSitting = new Set(sittings.flatMap(([, qs]) => qs.map((q) => q.id)));
  const rest = questions.filter((q) => q.pyq && !inSitting.has(q.id));
  if (rest.length >= (sittings.length ? 3 : 5)) sittings.push(['Other past papers', rest]);
  sittings.sort((a, b) => (a[0] === 'Other past papers') - (b[0] === 'Other past papers') || (b[1][0].year || '').localeCompare(a[1][0].year || '') || a[0].localeCompare(b[0]));
  sittings.forEach(([label, qs], i) => {
    const counts = {}; for (const q of qs) counts[q.paperId] = (counts[q.paperId] || 0) + 1;
    const p = syl.papers.find((x) => x.id === Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
    const year = (label.match(/20\d\d/) || [''])[0];
    const ids = qs.map((q) => q.id);
    sets.push({ ...base, ...paperMeta(p), ...yearsOf(qs), id: `qb-${exam}-paper-${hash(label).slice(0, 8)}`, kind: 'pyq', group: 'paper', order: 10 + i,
      title: year ? `${year} past paper` : sittings.length > 1 ? 'Other past papers' : 'Past paper questions', titleNp: year ? `${year} को प्रश्नपत्र` : sittings.length > 1 ? 'अन्य विगतका प्रश्न' : 'विगतका प्रश्न',
      paperLabel: label, level: 'Past papers', subject: ROMAN(p.name),
      timeLimitMinutes: minutesFor(ids.length), randomizeQuestions: false,
      description: `${ids.length} questions as asked in ${label}.`, descriptionNp: `${label} मा सोधिएका ${ids.length} प्रश्न।`, questionIds: ids });
  });

  // 3) PYQ subject-wise: only where a subject also has model questions (else it equals the subject set)
  let y = 0;
  for (const [uid, { paper, unit }] of Object.entries(unitInfo)) {
    const all = byUnit(uid);
    const pyq = all.filter((q) => q.pyq).sort((a, b) => b.year.localeCompare(a.year));
    if (pyq.length < 5 || pyq.length === all.length) continue;
    sets.push({ ...base, ...paperMeta(paper), ...subjMeta(unit), ...yearsOf(pyq), id: `qb-${exam}-pyq-${uid.split(':').slice(1).join('-')}`, kind: 'pyq', group: 'subject', order: 50 + y++,
      title: `${shortName} PYQ · ${unit.title}`, titleNp: `${shortNameNp} विगतका प्रश्न · ${unit.titleNp || unit.title}`,
      level: 'Past papers', subject: ROMAN(paper.name), topic: unit.title,
      timeLimitMinutes: minutesFor(pyq.length), randomizeQuestions: false,
      description: `Questions actually asked in past ${shortName} exams on "${unit.title}", newest first.`,
      descriptionNp: `"${unit.titleNp || unit.title}" मा विगतका परीक्षामा सोधिएका प्रश्न।`, questionIds: pyq.map((q) => q.id) });
  }

  // 4) Subject-wise (one subject = one syllabus unit, in sets of 25) and 5) topic-wise inside each subject
  let si = 0, ti = 0;
  const tiny = new Map(); // paperId -> { paper, units: [], qs: [] }
  for (const [uid, { paper, unit }] of Object.entries(unitInfo)) {
    const all = byUnit(uid);
    if (!all.length) continue;
    if (all.length < 5) {
      const t = tiny.get(paper.id) || { paper, units: [], qs: [] };
      t.units.push(unit); t.qs.push(...all); tiny.set(paper.id, t);
      continue;
    }
    // syllabus topic when the label matches; else the question's own topic label (older banks)
    const topicTitles = new Map((unit.topics || []).map((t) => [t.title, t]));
    const byTopic = new Map();
    for (const q of all) {
      const t = q.fineTopic && q.fineTopic !== unit.title ? q.fineTopic : '';
      if (t && !topicTitles.has(t)) topicTitles.set(t, { title: t, titleNp: t });
      byTopic.set(t, [...(byTopic.get(t) || []), q]);
    }
    const covered = [...topicTitles.values()].filter((t) => byTopic.has(t.title));
    const pool = shuffle(all, rng(`${exam}-${uid}-subject`));
    const k = Math.max(1, Math.round(pool.length / 25));
    const size = Math.ceil(pool.length / k);
    for (let i = 0; i < k; i++) {
      const ids = pool.slice(i * size, (i + 1) * size).map((q) => q.id);
      sets.push({ ...base, ...paperMeta(paper), ...subjMeta(unit), id: `qb-${exam}-sub-${uid.split(':').slice(1).join('-')}-${i + 1}`, kind: 'subject', order: 100 + si++,
        title: `${shortName} · ${clean(unit.title)}${k > 1 ? ` · Set ${i + 1}` : ''}`, titleNp: `${shortNameNp} · ${clean(unit.titleNp || unit.title)}${k > 1 ? ` · सेट ${i + 1}` : ''}`,
        part: k > 1 ? i + 1 : 0, level: ROMAN(paper.name), subject: ROMAN(paper.name), topic: clean(unit.title),
        topics: covered.map((t) => clean(t.title)), topicsNp: covered.map((t) => clean(t.titleNp || t.title)),
        timeLimitMinutes: minutesFor(ids.length), randomizeQuestions: true,
        description: `Questions on ${clean(unit.title)}: ${covered.map((t) => clean(t.title)).join('; ')}.`,
        descriptionNp: `${unit.titleNp || unit.title} का प्रश्न।`, questionIds: ids });
    }
    const big = covered.filter((t) => byTopic.get(t.title).length >= 5);
    const small = [...byTopic.entries()].filter(([t]) => !big.some((b) => b.title === t)).flatMap(([, qs]) => qs);
    const groups = big.map((t) => [t, byTopic.get(t.title)]);
    if (groups.length && small.length >= 3) groups.push([{ title: 'Other topics', titleNp: 'अन्य शीर्षक', other: true }, small]);
    if (groups.length < 2) continue; // one group = the whole subject; the subject set already covers it
    for (const [t, qs] of groups) {
      const ids = qs.map((q) => q.id);
      sets.push({ ...base, ...paperMeta(paper), ...subjMeta(unit), id: `qb-${exam}-topic-${hash(uid + t.title).slice(0, 10)}`, kind: 'topic', order: 300 + ti++,
        title: `${shortName} · ${clean(unit.title)} · ${clean(t.title)}`, titleNp: `${shortNameNp} · ${clean(unit.titleNp || unit.title)} · ${clean(t.titleNp || t.title)}`,
        level: ROMAN(paper.name), subject: ROMAN(paper.name), topic: clean(t.title), topicNp: clean(t.titleNp || t.title),
        timeLimitMinutes: minutesFor(ids.length), randomizeQuestions: true,
        description: `${unit.title} → ${t.title}.`, descriptionNp: `${unit.titleNp || unit.title} → ${t.titleNp || t.title}`, questionIds: ids });
    }
  }
  for (const { paper, units, qs } of tiny.values()) {
    const names = units.map((u) => clean(u.title)), namesNp = units.map((u) => clean(u.titleNp || u.title));
    sets.push({ ...base, ...paperMeta(paper), subjectName: 'Other subjects', subjectNameNp: 'अन्य विषय', id: `qb-${exam}-sub-${paper.id}-other`, kind: 'subject', order: 100 + si++,
      title: `${shortName} · Other subjects`, titleNp: `${shortNameNp} · अन्य विषय`, part: 0, level: ROMAN(paper.name), subject: ROMAN(paper.name),
      topics: names, topicsNp: namesNp, timeLimitMinutes: minutesFor(qs.length), randomizeQuestions: true,
      description: `Questions on ${names.join('; ')}.`, descriptionNp: `${namesNp.join('; ')} का प्रश्न।`, questionIds: qs.map((q) => q.id) });
  }
  for (const s of sets) s.totalQuestions = s.questionIds.length;
  allSets.push(...sets);
  console.log(`${exam}: ${questions.length} questions (${questions.filter((q) => q.pyq).length} PYQ), ${sets.filter((s) => s.kind === 'mock').length} mocks, ${sets.filter((s) => s.group === 'paper').length} past papers, ${sets.filter((s) => s.kind === 'pyq' && s.group === 'subject').length} PYQ subject sets, ${sets.filter((s) => s.kind === 'subject').length} subject sets, ${sets.filter((s) => s.kind === 'topic').length} topic sets`);
}
allSets.sort((a, b) => a.examRank - b.examRank || a.order - b.order);
fs.writeFileSync(path.join(outSets, 'sets.json'), JSON.stringify(allSets));
console.log(`total sets ${allSets.length}`);
