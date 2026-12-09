import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronLeft, Clock, FileText, History, Layers, ListChecks, RotateCcw, Timer } from 'lucide-react';
import type { Language, QuizAttempt, QuizSet } from '../types';
import { progressBySet, type SetProgress } from '../utils/attempts';
import { L, num } from '../utils/ui';

/**
 * Quiz bank by exam: a grid of exam cards (each with its character), and per exam a page
 * organised paper-wise: PYQ (topic-wise) → mock tests → subject-wise sets → topic-wise practice.
 * Exam pages live at /quiz/<exam-slug>.
 */
type BankSet = QuizSet & {
  kind?: 'mock' | 'subject' | 'topic' | 'pyq';
  examProfile?: string; examRank?: number; categoryNp?: string;
  examName?: string; examNameNp?: string; examOrg?: string; examLevel?: string;
  paperId?: string; paperName?: string; paperNameNp?: string; paperType?: string; paperOrder?: number;
  topic?: string; topicNp?: string; order?: number;
  group?: 'paper' | 'subject'; paperLabel?: string; yearFrom?: string; yearTo?: string;
  subjectName?: string; subjectNameNp?: string; topics?: string[]; topicsNp?: string[]; part?: number;
};

const TINTS = ['#cfe4ff', '#c9f3e1', '#ffe0c7', '#ffd6e3', '#e3f7c4', '#d9effd'];
const ORG_SHORT = (org = '') =>
  /public service/i.test(org) ? 'Lok Sewa (PSC)' : /teacher/i.test(org) ? 'TSC' : /police/i.test(org) ? 'Nepal Police' : /rastra bank/i.test(org) ? 'NRB' : org;
const PAPER_TYPE: Record<string, [string, string]> = {
  objective_mcq: ['Objective', 'वस्तुगत'],
  subjective_written: ['Subjective', 'विषयगत'],
  practical: ['Practical', 'प्रयोगात्मक'],
};

const slugFromPath = () => {
  const m = window.location.pathname.match(/^\/quiz(?:zes)?\/([^/?#]+)/i);
  return m ? decodeURIComponent(m[1]).toLowerCase() : '';
};

interface Props {
  sets: QuizSet[];
  lang: Language;
  onStart: (qs: QuizSet) => void;
  /** The learner's own attempts: attempted sets get a tick, best score and "Reattempt". */
  attempts?: QuizAttempt[];
  /** Rendered under the exam grid (other, admin-made quizzes). Hidden on an exam page. */
  children?: React.ReactNode;
}

export function QuizBankBrowser({ sets, lang, onStart, attempts = [], children }: Props) {
  const tr = L(lang);
  const np = lang === 'np';
  const [slug, setSlug] = useState(slugFromPath);
  const progress = useMemo(() => progressBySet(attempts), [attempts]);
  const doneIn = (list: BankSet[]) => list.filter((s) => progress.has(s.id)).length;
  /** "✓ Attempted · best 78% · 2 attempts" */
  const Done = ({ p, dark }: { p: SetProgress; dark?: boolean }) => (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${dark ? 'text-emerald-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
      <CheckCircle2 className="w-3.5 h-3.5" />
      {tr('Attempted', 'प्रयास गरियो')} · {tr('best', 'उत्कृष्ट')} {num(p.best, lang)}%{p.count > 1 ? ` · ${num(p.count, lang)}×` : ''}
    </span>
  );

  useEffect(() => {
    const sync = () => setSlug(slugFromPath());
    window.addEventListener('popstate', sync);
    window.addEventListener('ss:navigate', sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('ss:navigate', sync); };
  }, []);

  const go = (s: string) => {
    window.history.pushState({ tab: 'quizzes' }, '', s ? `/quiz/${s}` : '/quiz');
    setSlug(s);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exams = useMemo(() => {
    const by = new Map<string, BankSet[]>();
    for (const s of sets as BankSet[]) {
      if (!s.examProfile) continue;
      by.set(s.examProfile, [...(by.get(s.examProfile) || []), s]);
    }
    return [...by.entries()]
      .map(([id, list]) => {
        const f = list[0];
        const count = (k: string) => list.filter((s) => s.kind === k).length;
        return {
          id, list, rank: f.examRank ?? 99,
          name: f.category || id, nameNp: f.categoryNp || '', full: f.examName || '', fullNp: f.examNameNp || '',
          org: f.examOrg || '', level: f.examLevel || '',
          mocks: count('mock'), pyq: count('pyq'), practice: count('subject') + count('topic'),
          pyqQuestions: list.filter((s) => s.kind === 'pyq' && s.group === 'paper').reduce((a, s) => a + (s.totalQuestions || 0), 0),
          questions: list.filter((s) => s.kind === 'subject').reduce((a, s) => a + (s.totalQuestions || 0), 0),
          pastPapers: list.filter((s) => s.group === 'paper').length,
          subjects: new Set(list.filter((s) => s.kind === 'subject').map((s) => s.subjectName)).size,
          years: list.flatMap((s) => [s.yearFrom, s.yearTo]).filter(Boolean).sort() as string[],
        };
      })
      .sort((a, b) => a.rank - b.rank);
  }, [sets]);

  const exam = exams.find((e) => e.id === slug);
  const art = (id: string) => `/illustrations/exams/${id}.svg`;
  const hideBroken = (e: React.SyntheticEvent<HTMLImageElement>) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden');
  const minutes = (s: BankSet) => `${num(s.timeLimitMinutes, lang)} ${tr('min', 'मिनेट')}`;
  const qCount = (s: BankSet) => `${num(s.totalQuestions, lang)} ${tr('Q', 'प्रश्न')}`;

  // ------------------------------------------------------------------ exam page
  if (slug && exam) {
    const tint = TINTS[(exam.rank - 1 + TINTS.length) % TINTS.length];
    const papers = new Map<string, BankSet[]>();
    for (const s of exam.list) papers.set(s.paperId || 'all', [...(papers.get(s.paperId || 'all') || []), s]);
    const paperList = [...papers.entries()].sort((a, b) => (a[1][0].paperOrder ?? 0) - (b[1][0].paperOrder ?? 0));
    const ofKind = (list: BankSet[], k: string) => list.filter((s) => s.kind === k).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const subj = (s: BankSet) => (np ? s.subjectNameNp || s.subjectName : s.subjectName) || '';
    const shortTitle = (s: BankSet) => {
      if (s.group === 'paper') return np && s.titleNp ? s.titleNp : s.title;
      if (s.kind === 'topic') return (np ? s.topicNp || s.topic : s.topic) || '';
      if (s.kind === 'subject' || (s.kind === 'pyq' && s.subjectName)) return `${subj(s)}${s.part ? ` · ${tr('Set', 'सेट')} ${num(s.part, lang)}` : ''}`;
      if (s.kind === 'pyq' && s.topic) return s.topic;
      if (s.kind === 'pyq') return tr('Mixed topics', 'मिश्रित शीर्षक');
      const t = (np && s.titleNp ? s.titleNp : s.title) || '';
      return t.split(' · ').pop()!.replace(exam.name, '').replace(exam.nameNp, '').trim();
    };

    const Row = ({ icon, title, titleNp, count, children: kids }: { icon: React.ReactNode; title: string; titleNp: string; count: number; children: React.ReactNode }) => (
      <div className="flex flex-col gap-2.5">
        <h4 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-slate-500">
          {icon} {tr(title, titleNp)} <span className="font-medium normal-case tracking-normal">· {num(count, lang)}</span>
        </h4>
        {kids}
      </div>
    );
    const Tile = ({ s, accent, sub }: { s: BankSet; accent?: 'pyq'; sub?: string }) => {
      const p = progress.get(s.id);
      return (
        <button
          onClick={() => onStart(s)}
          className={`group text-left rounded-2xl border px-4 py-3 flex items-center gap-3 min-w-0 transition hover:-translate-y-0.5 hover:shadow-soft ${
            p ? 'bg-emerald-50/40 dark:bg-emerald-950/10 ' : 'bg-white dark:bg-slate-900 '
          }${accent === 'pyq' || p ? 'border-emerald-200 hover:border-emerald-400' : 'border-slate-200 dark:border-slate-800 hover:border-sky-300'}`}
        >
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-semibold text-ink dark:text-white leading-snug line-clamp-2">{shortTitle(s)}</div>
            {sub && <div className="text-[12px] text-slate-500 mt-0.5 line-clamp-1">{sub}</div>}
            <div className="text-[12.5px] text-slate-500 mt-0.5">{qCount(s)} · {minutes(s)}</div>
            {p && <div className="mt-1"><Done p={p} /></div>}
          </div>
          {p ? (
            <span className="shrink-0 inline-flex items-center gap-1 text-[12px] font-semibold text-ink dark:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-2.5 py-1">
              <RotateCcw className="w-3.5 h-3.5" /> {tr('Reattempt', 'फेरि')}
            </span>
          ) : (
            <ArrowRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-ink transition" />
          )}
        </button>
      );
    };

    return (
      <div className="flex flex-col gap-5">
        <button onClick={() => go('')} className="self-start inline-flex items-center gap-1.5 h-10 pl-3 pr-4 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-ink dark:text-white hover:bg-sky-50 transition">
          <ChevronLeft className="w-4 h-4" /> {tr('All exams', 'सबै परीक्षा')}
        </button>

        <section className="relative rounded-[28px] overflow-hidden p-5 sm:p-7 sm:pr-[250px] flex flex-col gap-3" style={{ background: `linear-gradient(135deg, ${tint} 0%, #ffffff 85%)` }}>
          <img src={art(exam.id)} alt="" aria-hidden="true" onError={hideBroken}
            className="ss-float self-center -mt-2 -mb-2 w-[150px] h-[150px] sm:absolute sm:m-0 sm:right-6 sm:top-1/2 sm:-translate-y-1/2 sm:w-[210px] sm:h-[210px] pointer-events-none" />
          <span className="self-start text-xs font-semibold text-ink bg-white/80 px-2.5 py-1 rounded-full">{ORG_SHORT(exam.org)}</span>
          <h2 className="font-display text-[26px] sm:text-[32px] font-semibold leading-tight text-ink">
            {np ? exam.fullNp || exam.full : exam.full} <span className="text-[18px] font-medium text-ink-soft">{np ? exam.full : exam.fullNp}</span>
          </h2>
          <p className="text-[14px] text-ink-soft">{exam.level}</p>
          <div className="flex flex-wrap gap-2 mt-1">
            {[
              exam.pyqQuestions ? [`${num(exam.pyqQuestions, lang)} ${tr('PYQs', 'विगतका प्रश्न')}`, 'bg-emerald-50 text-emerald-800'] : null,
              exam.pastPapers ? [`${num(exam.pastPapers, lang)} ${tr('past papers', 'विगतका प्रश्नपत्र')}`, 'bg-emerald-50 text-emerald-800'] : null,
              exam.subjects ? [`${num(exam.subjects, lang)} ${tr('subjects', 'विषय')}`, 'bg-white/80 text-ink'] : null,
              doneIn(exam.list) ? [`✓ ${num(doneIn(exam.list), lang)}/${num(exam.list.length, lang)} ${tr('sets done', 'सेट सम्पन्न')}`, 'bg-emerald-600 text-white'] : null,
              [`${num(exam.mocks, lang)} ${tr('mock tests', 'नमुना परीक्षा')}`, 'bg-white/80 text-ink'],
              [`${num(exam.practice, lang)} ${tr('practice sets', 'अभ्यास सेट')}`, 'bg-white/80 text-ink'],
              [`${num(exam.questions, lang)} ${tr('questions', 'प्रश्न')}`, 'bg-white/80 text-ink'],
            ].filter(Boolean).map(([t, c]) => (
              <span key={t} className={`text-[13px] font-semibold px-3 py-1.5 rounded-full ${c}`}>{t}</span>
            ))}
          </div>
        </section>

        {paperList.map(([pid, list]) => {
          const f = list[0];
          const pastPapers = ofKind(list, 'pyq').filter((s) => s.group === 'paper');
          const pyq = ofKind(list, 'pyq').filter((s) => s.group !== 'paper'), mocks = ofKind(list, 'mock'), subjects = ofKind(list, 'subject'), topics = ofKind(list, 'topic');
          const topicGroups = [...topics.reduce((m, s) => m.set(subj(s), [...(m.get(subj(s)) || []), s]), new Map<string, BankSet[]>()).entries()];
          const type = PAPER_TYPE[f.paperType || ''];
          return (
            <section key={pid} className="rounded-[24px] bg-white/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 flex flex-col gap-5">
              <header className="flex items-start gap-3">
                <div className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center text-ink" style={{ background: tint }}>
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[18px] font-semibold text-ink dark:text-white leading-snug">{np ? f.paperNameNp : f.paperName}</h3>
                  <p className="text-[13px] text-slate-500 mt-0.5">
                    {np ? f.paperName : f.paperNameNp}
                    {type && <> · {tr(type[0], type[1])}</>}
                  </p>
                </div>
              </header>

              {pastPapers.length > 0 && (
                <Row icon={<CalendarDays className="w-4 h-4 text-emerald-600" />} title="Previous year papers" titleNp="विगतका प्रश्नपत्र" count={pastPapers.length}>
                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))]">
                    {pastPapers.map((s) => <Tile key={s.id} s={s} accent="pyq" sub={s.paperLabel} />)}
                  </div>
                </Row>
              )}

              {pyq.length > 0 && (
                <Row icon={<History className="w-4 h-4 text-emerald-600" />} title="Previous year questions (subject-wise)" titleNp="विगतका प्रश्न (विषयगत)" count={pyq.length}>
                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))]">
                    {pyq.map((s) => <Tile key={s.id} s={s} accent="pyq" />)}
                  </div>
                </Row>
              )}

              {mocks.length > 0 && (
                <Row icon={<Timer className="w-4 h-4 text-sky-600" />} title="Mock tests" titleNp="नमुना परीक्षा" count={mocks.length}>
                  <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr))]">
                    {mocks.map((s) => (
                      <article key={s.id} className={`rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border flex flex-col ${progress.get(s.id) ? 'border-emerald-300' : 'border-slate-200 dark:border-slate-800'}`}>
                        <div className="px-4 pt-3.5 pb-3" style={{ background: `linear-gradient(135deg, ${tint}, #ffffff)` }}>
                          <div className="text-[16px] font-semibold text-ink">{shortTitle(s)}</div>
                          <div className="flex gap-3 text-[12.5px] text-ink-soft mt-1">
                            <span className="inline-flex items-center gap-1"><ListChecks className="w-3.5 h-3.5" />{qCount(s)}</span>
                            <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{minutes(s)}</span>
                            {!!s.negativeMarkRate && <span>−{Math.round(s.negativeMarkRate * 100)}%</span>}
                          </div>
                          {progress.get(s.id) && <div className="mt-1.5"><Done p={progress.get(s.id)!} /></div>}
                        </div>
                        <button onClick={() => onStart(s)} className={`m-3 mt-2.5 h-10 rounded-full text-sm font-medium transition inline-flex items-center justify-center gap-1.5 ${progress.get(s.id) ? 'bg-white text-ink border border-slate-300 hover:bg-slate-50' : 'bg-ink text-white hover:bg-slate-800'}`}>
                          {progress.get(s.id) ? <><RotateCcw className="w-4 h-4" /> {tr('Reattempt', 'फेरि दिनुहोस्')}</> : <>{tr('Start mock', 'परीक्षा सुरु')} →</>}
                        </button>
                      </article>
                    ))}
                  </div>
                </Row>
              )}

              {subjects.length > 0 && (
                <Row icon={<Layers className="w-4 h-4 text-amber-600" />} title="Subject-wise practice" titleNp="विषयगत अभ्यास" count={subjects.length}>
                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
                    {subjects.map((s) => {
                      const tl = (np ? s.topicsNp : s.topics) || [];
                      const p = progress.get(s.id);
                      return (
                        <button key={s.id} onClick={() => onStart(s)}
                          className={`group text-left rounded-2xl border p-4 flex flex-col gap-2 min-w-0 transition hover:-translate-y-0.5 hover:shadow-soft ${p ? 'border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300'}`}>
                          <div className="flex items-start gap-2.5">
                            <div className="w-9 h-9 shrink-0 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"><BookOpen className="w-4 h-4" /></div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[15px] font-semibold text-ink dark:text-white leading-snug">{shortTitle(s)}</div>
                              <div className="text-[12px] text-slate-500 mt-0.5">{np ? s.subjectName : s.subjectNameNp}</div>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-1 shrink-0 text-slate-400 group-hover:text-ink transition" />
                          </div>
                          {tl.length > 0 && (
                            <p className="text-[12.5px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{tr('Topics', 'शीर्षक')}: </span>{tl.join(' · ')}
                            </p>
                          )}
                          <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[12.5px] text-slate-500">{qCount(s)} · {minutes(s)}</span>
                            {p && <Done p={p} />}
                          </div>
                          {p && (
                            <span className="self-start inline-flex items-center gap-1 text-[12px] font-semibold text-ink dark:text-white border border-slate-300 dark:border-slate-700 rounded-full px-2.5 py-1">
                              <RotateCcw className="w-3.5 h-3.5" /> {tr('Reattempt', 'फेरि दिनुहोस्')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </Row>
              )}

              {topicGroups.length > 0 && (
                <Row icon={<ListChecks className="w-4 h-4 text-violet-600" />} title="Topic-wise practice" titleNp="शीर्षकगत अभ्यास" count={topics.length}>
                  <div className="flex flex-col gap-4">
                    {topicGroups.map(([name, list]) => (
                      <div key={name} className="flex flex-col gap-2">
                        <div className="text-[14px] font-semibold text-ink dark:text-white flex items-center gap-2">
                          <span className="w-1.5 h-4 rounded-full bg-violet-400" /> {name}
                        </div>
                        <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr))]">
                          {list.map((s) => <Tile key={s.id} s={s} />)}
                        </div>
                      </div>
                    ))}
                  </div>
                </Row>
              )}
            </section>
          );
        })}
      </div>
    );
  }

  // ------------------------------------------------------------------ exam grid
  return (
    <div className="flex flex-col gap-8">
      {exams.length > 0 && (() => {
        // Honest headline from the real data: switch to the PYQ count once there are 100+ dated past-paper questions.
        const totalQ = exams.reduce((a, e) => a + e.questions, 0);
        const totalPyq = exams.reduce((a, e) => a + e.pyqQuestions, 0);
        const floor = (n: number) => (n >= 100 ? Math.floor(n / 100) * 100 : n);
        const pyqLed = totalPyq >= 100;
        const ys = exams.flatMap((e) => e.years).sort();
        const range = ys.length ? `${ys[0]}–${ys[ys.length - 1]}` : '2072–2082';
        const rangeNp = range.replace(/\d/g, (d) => '०१२३४५६७८९'[+d]);
        return (
          <section className="relative overflow-hidden rounded-[24px] bg-ink text-white px-5 py-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
              <span className="self-start inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-200 bg-emerald-400/15 px-3 py-1 rounded-full">
                <History className="w-3.5 h-3.5" /> {tr(`Past papers ${range}`, `विगतका प्रश्नपत्र ${rangeNp}`)}
              </span>
              <h2 className="font-display text-[20px] sm:text-[24px] font-semibold leading-snug">
                {pyqLed
                  ? tr(`${num(floor(totalPyq), lang)}+ real PYQs from past exams, with the year they were asked`, `वर्षसहित विगतका परीक्षामा सोधिएका ${num(floor(totalPyq), lang)}+ वास्तविक प्रश्न`)
                  : tr(`${num(floor(totalQ), lang)}+ questions built on 10 years of Lok Sewa papers`, `१० वर्षका लोक सेवा प्रश्नपत्रमा आधारित ${num(floor(totalQ), lang)}+ प्रश्न`)}
              </h2>
              <p className="text-[13.5px] text-white/70">
                {pyqLed
                  ? tr(`Plus ${num(floor(totalQ - totalPyq), lang)}+ practice questions in the same pattern, mock tests, and subject-wise and topic-wise sets.`, `साथै सोही ढाँचाका ${num(floor(totalQ - totalPyq), lang)}+ अभ्यास प्रश्न, नमुना परीक्षा, विषयगत र शीर्षकगत सेट।`)
                  : tr('Real past-paper questions (PYQ) are marked with the exam and year they were asked. Bilingual, with explanations.', 'वास्तविक विगतका प्रश्नमा परीक्षा र वर्ष उल्लेख छ। नेपाली–अंग्रेजी दुवैमा, व्याख्यासहित।')}
              </p>
            </div>
            <div className="flex sm:flex-col gap-2 shrink-0 text-[13px] font-semibold">
              <span className="bg-white/10 px-3 py-1.5 rounded-full">{num(exams.length, lang)} {tr('exams', 'परीक्षा')}</span>
              {totalPyq > 0 && <span className="bg-emerald-400/20 text-emerald-100 px-3 py-1.5 rounded-full">{num(totalPyq, lang)} {tr('PYQs so far', 'विगतका प्रश्न')}</span>}
            </div>
          </section>
        );
      })()}
      {exams.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold text-ink dark:text-white">{tr('Choose your exam', 'आफ्नो परीक्षा छान्नुहोस्')}</h2>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
            {exams.map((e) => (
              <a
                key={e.id}
                href={`/quiz/${e.id}`}
                onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); go(e.id); }}
                className="group rounded-[24px] overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col transition hover:-translate-y-1 hover:shadow-soft"
              >
                <div className="relative h-[172px] flex items-end justify-center overflow-hidden" style={{ background: `linear-gradient(160deg, ${TINTS[(e.rank - 1 + TINTS.length) % TINTS.length]} 0%, #ffffff 100%)` }}>
                  <span className="absolute top-3 left-3 text-[11.5px] font-semibold text-ink bg-white/85 px-2.5 py-1 rounded-full">{ORG_SHORT(e.org)}</span>
                  {e.pyqQuestions > 0 && <span className="absolute top-3 right-3 text-[11.5px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full">{num(e.pyqQuestions, lang)} PYQ</span>}
                  <img src={art(e.id)} alt="" aria-hidden="true" onError={hideBroken} className="ss-hover-bob h-[190px] w-[190px] translate-y-[18px] group-hover:translate-y-[12px]" />
                </div>
                <div className="p-4 flex flex-col gap-1 flex-1">
                  <div className="text-[18px] font-semibold text-ink dark:text-white">{np ? e.nameNp || e.name : e.name}</div>
                  <div className="text-[13px] text-slate-500">{np ? e.name : e.nameNp}</div>
                  {doneIn(e.list) > 0 && (
                    <div className="mt-2 flex flex-col gap-1">
                      <div className="flex justify-between text-[12px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {num(doneIn(e.list), lang)}/{num(e.list.length, lang)} {tr('sets done', 'सेट सम्पन्न')}</span>
                        <span>{num(Math.round((doneIn(e.list) / e.list.length) * 100), lang)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(doneIn(e.list) / e.list.length) * 100}%` }} />
                      </div>
                    </div>
                  )}
                  <div className="mt-auto pt-3 flex items-center justify-between text-[12.5px] text-slate-600 dark:text-slate-400">
                    <span>{e.pastPapers ? <>{num(e.pastPapers, lang)} {tr('papers', 'प्रश्नपत्र')} · </> : null}{num(e.subjects, lang)} {tr('subjects', 'विषय')} · {num(e.questions, lang)} {tr('Q', 'प्रश्न')}</span>
                    <span className="font-semibold text-ink dark:text-white">{tr('Open', 'खोल्नुहोस्')} →</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
      {children}
    </div>
  );
}
