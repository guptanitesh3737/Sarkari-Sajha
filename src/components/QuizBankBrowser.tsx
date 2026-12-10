import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronLeft, Clock, FileText, History, Layers, ListChecks, RotateCcw, Timer } from 'lucide-react';
import type { Language, QuizAttempt, QuizSet } from '../types';
import { progressBySet, type SetProgress } from '../utils/attempts';
import { L, num } from '../utils/ui';
import { SketchRing } from './dashboard/ReportCard';
import { Character } from './characters/Character';
import { TickSticker } from './quiz/QuizBits';
import '../styles/quiz.css';

/**
 * Quiz bank by exam: a grid of illustrated exam cards (each with a ring of sets done), and per exam a page
 * laid out as a numbered path: past papers → PYQ by subject → mock tests → subject practice → topic practice.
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
const TAPES = ['#bfe0f7', '#c9f3e1', '#ffd6a8', '#ffc9d9', '#d9f2b4', '#cfe4ff'];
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
  /** "✓ Attempted · best 78% · 2×" */
  const Done = ({ p }: { p: SetProgress }) => (
    <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span>{tr('Attempted', 'प्रयास गरियो')} · {tr('best', 'उत्कृष्ट')} {num(p.best, lang)}%{p.count > 1 ? ` · ${num(p.count, lang)}×` : ''}</span>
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
  const qCount = (s: BankSet) => `${num(s.totalQuestions, lang)} ${tr('questions', 'प्रश्न')}`;
  const tintOf = (rank: number) => TINTS[(rank - 1 + TINTS.length) % TINTS.length];

  // ------------------------------------------------------------------ exam page
  if (slug && exam) {
    const tint = tintOf(exam.rank);
    const done = doneIn(exam.list);
    const pct = exam.list.length ? Math.round((done / exam.list.length) * 100) : 0;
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

    /** One step of the path: big numbered dot, title, "2 of 5 done" and the cards. */
    const Step = ({ n, icon, title, hint, list, color, children: kids }: {
      n: number; icon: React.ReactNode; title: string; hint: string; list: BankSet[]; color: string; children: React.ReactNode;
    }) => {
      const d = doneIn(list);
      const all = d === list.length && d > 0;
      return (
        <div className="qz-step">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 max-[480px]:mt-0 mb-3">
            <span className={`qz-step-dot ${all ? 'done' : ''}`} style={{ ['--dot' as any]: color }}>
              {all ? <CheckCircle2 className="w-5 h-5" strokeWidth={3} /> : num(n, lang)}
            </span>
            <h4 className="flex items-center gap-2 font-display text-[19px] font-semibold text-ink dark:text-white">{icon} {title}</h4>
            <span className={`text-[13px] font-semibold px-2.5 py-0.5 rounded-full ${d ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
              {d ? tr(`${d} of ${list.length} done`, `${num(list.length, lang)} मध्ये ${num(d, lang)} सकियो`) : tr(`${list.length} sets`, `${num(list.length, lang)} सेट`)}
            </span>
          </div>
          <p className="-mt-2 mb-3 text-[13.5px] text-slate-500 dark:text-slate-400">{hint}</p>
          {kids}
        </div>
      );
    };

    /** A set card: title, size, and either "Start" or the green tick with best score + Reattempt. */
    const SetCard = ({ s, sub, extra }: { s: BankSet; sub?: string; extra?: React.ReactNode }) => {
      const p = progress.get(s.id);
      return (
        <button onClick={() => onStart(s)} className={`qz-set group ${p ? 'done' : ''}`}>
          {p && <TickSticker />}
          <div className="text-[15.5px] font-semibold text-ink dark:text-white leading-snug line-clamp-2 pr-4">{shortTitle(s)}</div>
          {sub && <div className="text-[12.5px] text-slate-500 dark:text-slate-400 line-clamp-1">{sub}</div>}
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><ListChecks className="w-3.5 h-3.5" />{qCount(s)}</span>
            <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{minutes(s)}</span>
            {!!s.negativeMarkRate && s.kind === 'mock' && <span className="text-rose-600 dark:text-rose-400">−{num(Math.round(s.negativeMarkRate * 100), lang)}% {tr('per wrong', 'गलतमा')}</span>}
          </div>
          {extra}
          <div className="mt-auto pt-1 flex items-center justify-between gap-2">
            {p ? <Done p={p} /> : <span />}
            {p ? (
              <span className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-full text-[13px] font-semibold bg-white text-ink border-2 border-ink dark:bg-slate-900 dark:text-white dark:border-slate-300">
                <RotateCcw className="w-3.5 h-3.5" /> {tr('Reattempt', 'फेरि दिनुहोस्')}
              </span>
            ) : (
              <span className="shrink-0 inline-flex items-center gap-1 h-8 px-3.5 rounded-full text-[13px] font-semibold bg-ink text-white dark:bg-white dark:text-ink">
                {tr('Start', 'सुरु')} <ArrowRight className="w-3.5 h-3.5 transition group-hover:translate-x-0.5" />
              </span>
            )}
          </div>
        </button>
      );
    };
    const GRID = {
      220: 'grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr))]',
      240: 'grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))]',
      260: 'grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]',
    } as const;
    const grid = (min: keyof typeof GRID) => GRID[min];

    return (
      <div className="flex flex-col gap-6">
        <button onClick={() => go('')} className="self-start inline-flex items-center gap-1.5 h-11 pl-3 pr-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-[14px] font-semibold text-ink dark:text-white hover:border-ink transition">
          <ChevronLeft className="w-4 h-4" /> {tr('All exams', 'सबै परीक्षा')}
        </button>

        {/* Hero: exam picture, name and a ring of how much is done */}
        <section className="rc-paper p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5 rc-pop">
          <span className="rc-tape" style={{ ['--tape' as any]: TAPES[(exam.rank - 1 + TAPES.length) % TAPES.length] }} />
          <div className="shrink-0 self-center w-[150px] h-[150px] sm:w-[180px] sm:h-[180px] rounded-full grid place-items-center" style={{ background: tint }}>
            <img src={art(exam.id)} alt="" aria-hidden="true" decoding="async" onError={hideBroken} className="ss-float w-[130px] h-[130px] sm:w-[160px] sm:h-[160px]" />
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <span className="self-start text-xs font-semibold text-ink bg-white dark:bg-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-full">{ORG_SHORT(exam.org)}</span>
            <h2 className="font-display text-[26px] sm:text-[32px] font-semibold leading-tight text-ink dark:text-white">
              {np ? exam.fullNp || exam.full : exam.full}
            </h2>
            <p className="text-[15px] text-slate-500 dark:text-slate-400">{np ? exam.full : exam.fullNp}{exam.level ? ` · ${exam.level}` : ''}</p>
            <div className="flex flex-wrap gap-2 mt-1">
              {[
                exam.pastPapers ? [`${num(exam.pastPapers, lang)} ${tr(exam.pastPapers === 1 ? 'past paper' : 'past papers', 'विगतका प्रश्नपत्र')}`, 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'] : null,
                exam.pyqQuestions ? [`${num(exam.pyqQuestions, lang)} ${tr('PYQs', 'विगतका प्रश्न')}`, 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'] : null,
                [`${num(exam.mocks, lang)} ${tr('mock tests', 'नमुना परीक्षा')}`, 'bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200'],
                [`${num(exam.practice, lang)} ${tr('practice sets', 'अभ्यास सेट')}`, 'bg-[#fbe5d8] text-[#9a3412] dark:bg-[#3a2620] dark:text-[#fdba74]'],
                exam.subjects ? [`${num(exam.subjects, lang)} ${tr('subjects', 'विषय')}`, 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'] : null,
                [`${num(exam.questions, lang)} ${tr('questions', 'प्रश्न')}`, 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'],
              ].filter(Boolean).map(([t, c]) => (
                <span key={t} className={`text-[13px] font-semibold px-3 py-1.5 rounded-full ${c}`}>{t}</span>
              ))}
            </div>
          </div>
          <div className="shrink-0 self-center flex flex-col items-center gap-1">
            <SketchRing value={pct} size={120} color="#12a150" label={tr('Sets done', 'सम्पन्न सेट')}>
              <div>
                <div className="rc-big text-[28px]">{num(done, lang)}<span className="text-[16px] text-slate-400">/{num(exam.list.length, lang)}</span></div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">{tr('sets done', 'सेट सकियो')}</div>
              </div>
            </SketchRing>
            <span className="rc-hand text-[15px] text-[#c2410c] dark:text-[#fdba74]">{done ? tr('Keep going!', 'जारी राख्नुहोस्!') : tr('Start with step 1', 'चरण १ बाट सुरु')}</span>
          </div>
        </section>

        {paperList.map(([pid, list]) => {
          const f = list[0];
          const pastPapers = ofKind(list, 'pyq').filter((s) => s.group === 'paper');
          const pyq = ofKind(list, 'pyq').filter((s) => s.group !== 'paper'), mocks = ofKind(list, 'mock'), subjects = ofKind(list, 'subject'), topics = ofKind(list, 'topic');
          const topicGroups = [...topics.reduce((m, s) => m.set(subj(s), [...(m.get(subj(s)) || []), s]), new Map<string, BankSet[]>()).entries()];
          const type = PAPER_TYPE[f.paperType || ''];
          let n = 0;
          return (
            <section key={pid} className="rounded-[26px] bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 sm:p-7 flex flex-col gap-6">
              <header className="flex items-start gap-3">
                <div className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-ink rotate-[-4deg]" style={{ background: tint }}>
                  <FileText className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[21px] font-semibold text-ink dark:text-white leading-snug">{np ? f.paperNameNp : f.paperName}</h3>
                  <p className="text-[13.5px] text-slate-500 mt-0.5">
                    {np ? f.paperName : f.paperNameNp}
                    {type && <> · {tr(type[0], type[1])}</>}
                  </p>
                </div>
              </header>

              <div className="qz-path">
                {pastPapers.length > 0 && (
                  <Step n={++n} list={pastPapers} color="#c9f3e1" icon={<CalendarDays className="w-5 h-5 text-emerald-600" />}
                    title={tr('Past papers', 'विगतका प्रश्नपत्र')} hint={tr('The real papers from earlier years. Start here.', 'अघिल्ला वर्षका वास्तविक प्रश्नपत्र। यहाँबाट सुरु गर्नुहोस्।')}>
                    <div className={grid(240)}>
                      {pastPapers.map((s) => <SetCard key={s.id} s={s} sub={s.paperLabel} />)}
                    </div>
                  </Step>
                )}

                {pyq.length > 0 && (
                  <Step n={++n} list={pyq} color="#dff1e1" icon={<History className="w-5 h-5 text-emerald-600" />}
                    title={tr('Past questions by subject', 'विगतका प्रश्न (विषयगत)')} hint={tr('Old exam questions, grouped by subject.', 'पुराना परीक्षाका प्रश्न, विषय अनुसार।')}>
                    <div className={grid(240)}>
                      {pyq.map((s) => <SetCard key={s.id} s={s} />)}
                    </div>
                  </Step>
                )}

                {mocks.length > 0 && (
                  <Step n={++n} list={mocks} color="#cfe4ff" icon={<Timer className="w-5 h-5 text-sky-600" />}
                    title={tr('Mock tests', 'नमुना परीक्षा')} hint={tr('A full paper with a timer, just like exam day.', 'परीक्षाको दिन जस्तै, समयसहित पूरा प्रश्नपत्र।')}>
                    <div className={grid(240)}>
                      {mocks.map((s) => <SetCard key={s.id} s={s} />)}
                    </div>
                  </Step>
                )}

                {subjects.length > 0 && (
                  <Step n={++n} list={subjects} color="#fbe5d8" icon={<Layers className="w-5 h-5 text-amber-600" />}
                    title={tr('Practise by subject', 'विषयगत अभ्यास')} hint={tr('One subject at a time.', 'एक पटकमा एउटा विषय।')}>
                    <div className={grid(260)}>
                      {subjects.map((s) => {
                        const tl = (np ? s.topicsNp : s.topics) || [];
                        return (
                          <SetCard key={s.id} s={s} sub={np ? s.subjectName : s.subjectNameNp}
                            extra={tl.length > 0 && (
                              <p className="text-[12.5px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                                <BookOpen className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-amber-600" />{tl.join(' · ')}
                              </p>
                            )} />
                        );
                      })}
                    </div>
                  </Step>
                )}

                {topicGroups.length > 0 && (
                  <Step n={++n} list={topics} color="#ffe9f0" icon={<ListChecks className="w-5 h-5 text-rose-500" />}
                    title={tr('Practise by topic', 'शीर्षकगत अभ्यास')} hint={tr('Small sets on one topic. Good for weak spots.', 'एउटा शीर्षकका साना सेट। कमजोर भाग सुधार्न राम्रो।')}>
                    <div className="flex flex-col gap-5">
                      {topicGroups.map(([name, tl]) => (
                        <div key={name} className="flex flex-col gap-2.5">
                          <div className="text-[15px] font-semibold text-ink dark:text-white flex items-center gap-2">
                            <span className="w-2 h-5 rounded-full bg-rose-300" /> {name}
                            <span className="text-[12.5px] font-medium text-slate-500">{num(doneIn(tl), lang)}/{num(tl.length, lang)}</span>
                          </div>
                          <div className={grid(220)}>
                            {tl.map((s) => <SetCard key={s.id} s={s} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Step>
                )}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  // ------------------------------------------------------------------ exam grid
  const allDone = exams.reduce((a, e) => a + doneIn(e.list), 0);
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
          <section className="rc-paper p-5 sm:p-7 flex flex-col md:flex-row md:items-center gap-5 rc-pop">
            <span className="rc-tape" style={{ ['--tape' as any]: '#ffd6a8' }} />
            <div className="hidden md:block shrink-0 -my-2"><Character pose={allDone ? 'cheer' : 'read'} size={130} /></div>
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <span className="self-start inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-3 py-1 rounded-full">
                <History className="w-3.5 h-3.5" /> {tr(`Past papers ${range}`, `विगतका प्रश्नपत्र ${rangeNp}`)}
              </span>
              <h2 className="font-display text-[21px] sm:text-[26px] font-semibold leading-snug text-ink dark:text-white">
                {pyqLed
                  ? tr(`${num(floor(totalPyq), lang)}+ real PYQs from past exams, with the year they were asked`, `वर्षसहित विगतका परीक्षामा सोधिएका ${num(floor(totalPyq), lang)}+ वास्तविक प्रश्न`)
                  : tr(`${num(floor(totalQ), lang)}+ questions built on 10 years of Lok Sewa papers`, `१० वर्षका लोक सेवा प्रश्नपत्रमा आधारित ${num(floor(totalQ), lang)}+ प्रश्न`)}
              </h2>
              <p className="text-[14px] text-slate-600 dark:text-slate-300">
                {pyqLed
                  ? tr(`Plus ${num(floor(totalQ - totalPyq), lang)}+ practice questions in the same pattern, mock tests, and subject-wise and topic-wise sets.`, `साथै सोही ढाँचाका ${num(floor(totalQ - totalPyq), lang)}+ अभ्यास प्रश्न, नमुना परीक्षा, विषयगत र शीर्षकगत सेट।`)
                  : tr('Real past-paper questions (PYQ) are marked with the exam and year they were asked. Bilingual, with explanations.', 'वास्तविक विगतका प्रश्नमा परीक्षा र वर्ष उल्लेख छ। नेपाली–अंग्रेजी दुवैमा, व्याख्यासहित।')}
              </p>
              <p className="rc-hand text-[17px] text-[#c2410c] dark:text-[#fdba74]">
                {allDone
                  ? tr(`You have finished ${allDone} ${allDone === 1 ? 'set' : 'sets'}. Pick an exam to keep going.`, `तपाईंले ${num(allDone, lang)} सेट सक्नुभयो। जारी राख्न परीक्षा छान्नुहोस्।`)
                  : tr('Pick your exam below. I will tick every set you finish.', 'तल आफ्नो परीक्षा छान्नुहोस्। सकेको हरेक सेटमा म टिक लगाउँछु।')}
              </p>
            </div>
            <div className="flex md:flex-col gap-2 shrink-0">
              <div className="rc-tile blue !py-3 !px-5 min-w-[104px]">
                <span className="rc-big text-[30px]">{num(exams.length, lang)}</span>
                <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{tr('exams', 'परीक्षा')}</span>
              </div>
              {totalPyq > 0 && (
                <div className="rc-tile mint !py-3 !px-5 min-w-[104px]">
                  <span className="rc-big text-[30px]">{num(totalPyq, lang)}</span>
                  <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{tr('PYQs so far', 'विगतका प्रश्न')}</span>
                </div>
              )}
            </div>
          </section>
        );
      })()}
      {exams.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-[20px] font-semibold text-ink dark:text-white">{tr('Choose your exam', 'आफ्नो परीक्षा छान्नुहोस्')}</h2>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
            {exams.map((e, i) => {
              const d = doneIn(e.list);
              const pct = e.list.length ? Math.round((d / e.list.length) * 100) : 0;
              return (
                <a
                  key={e.id}
                  href={`/quiz/${e.id}`}
                  onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); go(e.id); }}
                  className="group qz-exam rc-pop"
                  style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                >
                  <div className="relative h-[168px] flex items-end justify-center" style={{ background: tintOf(e.rank) }}>
                    <span className="absolute top-3 left-3 text-[11.5px] font-semibold text-ink bg-white/85 px-2.5 py-1 rounded-full">{ORG_SHORT(e.org)}</span>
                    {e.pyqQuestions > 0 && <span className="absolute top-3 right-3 text-[11.5px] font-semibold text-emerald-800 bg-white/85 px-2.5 py-1 rounded-full">{num(e.pyqQuestions, lang)} PYQ</span>}
                    <div className="absolute inset-0 overflow-hidden flex items-end justify-center">
                      <img src={art(e.id)} alt="" aria-hidden="true" loading="lazy" decoding="async" width={180} height={180} onError={hideBroken} className="ss-hover-bob h-[180px] w-[180px] translate-y-[16px]" />
                    </div>
                    <span className="qz-ring-badge">
                      <SketchRing value={pct} size={64} color="#12a150" label={tr(`${d} of ${e.list.length} sets done`, `${num(e.list.length, lang)} मध्ये ${num(d, lang)} सेट सकियो`)}>
                        {d > 0
                          ? <span className="font-display font-bold text-[15px] text-emerald-700 dark:text-emerald-400">{num(pct, lang)}%</span>
                          : <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{tr('New', 'नयाँ')}</span>}
                      </SketchRing>
                    </span>
                  </div>
                  <div className="p-4 pt-3 flex flex-col gap-1 flex-1">
                    <div className="text-[19px] font-semibold text-ink dark:text-white pr-16 leading-snug">{np ? e.nameNp || e.name : e.name}</div>
                    <div className="text-[13.5px] text-slate-500 dark:text-slate-400 pr-16">{np ? e.name : e.nameNp}</div>
                    <div className={`mt-2 text-[13.5px] font-semibold ${d ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                      {d
                        ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> {tr(`${d} of ${e.list.length} sets done`, `${num(e.list.length, lang)} मध्ये ${num(d, lang)} सेट सकियो`)}</span>
                        : tr(`${e.list.length} sets to practise`, `अभ्यासका ${num(e.list.length, lang)} सेट`)}
                    </div>
                    <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                      <span className="text-[12.5px] text-slate-500 dark:text-slate-400">
                        {e.pastPapers ? <>{num(e.pastPapers, lang)} {tr(e.pastPapers === 1 ? 'paper' : 'papers', 'प्रश्नपत्र')} · </> : null}{num(e.subjects, lang)} {tr('subjects', 'विषय')}
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1 h-9 px-4 rounded-full bg-ink text-white dark:bg-white dark:text-ink text-[13.5px] font-semibold">
                        {tr('Open', 'खोल्नुहोस्')} <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
      {children}
    </div>
  );
}
