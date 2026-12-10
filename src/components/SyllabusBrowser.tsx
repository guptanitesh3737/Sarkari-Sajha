import React, { useState, useEffect } from 'react';
import { Character } from './characters/Character';
import { SignInGate } from './SignInGate';
import {
  CheckCircle2,
  FileText,
  Search,
  Mic,
  MicOff,
  Sparkles,
  ArrowRight,
  Award,
  Layers,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Clock,
  Target,
  HelpCircle,
  Check,
} from 'lucide-react';
import { SyllabusPost, SyllabusPaper, SyllabusChapter, Language, UserSubscription } from '../types';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { setPageSEO, setSyllabusSchema, setBreadcrumbSchema } from '../utils/seo';
import { num, L, H1 } from '../utils/ui';
import { Coach, SketchRing } from './dashboard/ReportCard';
import { TINTS, ROMAN, FactChip, GrowBar, StagePath, examFacts, durationText } from './syllabus/parts';
import { usePractice } from './syllabus/usePractice';
import '../styles/syllabus.css';

interface SyllabusBrowserProps {
  lang: Language;
  onLaunchQuiz?: (quizSetId: string) => void;
  onOpenSubjective?: (examProfile: string) => void;
  onOpenUpgrade?: () => void;
  subscription?: UserSubscription;
  /** Full exam pages are for signed-in users only. */
  signedIn?: boolean;
  authChecked?: boolean;
  onOpenAuth?: () => void;
}

export function SyllabusBrowser({
  lang,
  onLaunchQuiz,
  onOpenSubjective,
  onOpenUpgrade,
  subscription,
  signedIn = true,
  authChecked = true,
  onOpenAuth,
}: SyllabusBrowserProps) {
  const [posts, setPosts] = useState<SyllabusPost[]>([]);
  const slugFromPath = () => {
    const m = window.location.pathname.match(/^\/syllabus\/([^/?#]+)/i);
    return m ? decodeURIComponent(m[1]).toLowerCase() : '';
  };
  const [slug, setSlug] = useState<string>(slugFromPath);
  useEffect(() => {
    const sync = () => {
      setSlug(slugFromPath());
      setSearchQuery('');
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('ss:navigate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('ss:navigate', sync);
    };
  }, []);
  const openExam = (p: SyllabusPost) => {
    const next = `/syllabus/${(p as any).slug || p.id}`;
    window.history.pushState({ tab: 'syllabus' }, '', next);
    setSlug(((p as any).slug || p.id).toLowerCase());
    setSearchQuery('');
    setOpenPapers({});
    setExpandedChapterId(null);
    window.scrollTo({ top: 0 });
  };
  const backToList = () => {
    window.history.pushState({ tab: 'syllabus' }, '', '/syllabus');
    setSlug('');
    setSearchQuery('');
    window.scrollTo({ top: 0 });
  };
  const [selectedPaperIndex, setSelectedPaperIndex] = useState<number>(0);
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Devanagari Voice to Text
  const { isListening, toggleListening, transcript } = useSpeechToText({
    lang: lang === 'np' ? 'ne-NP' : 'en-US',
    onTranscript: (t) => setSearchQuery(t)
  });

  useEffect(() => {
    if (transcript) {
      setSearchQuery(transcript);
    }
  }, [transcript]);

  useEffect(() => {
    fetch('/api/syllabus')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          data.sort((a: any, b: any) => (Number(a.rank) || 99) - (Number(b.rank) || 99));
          setPosts(data);
        }
      })
      .catch(err => console.error('Error fetching syllabus:', err))
      .finally(() => setLoading(false));
  }, []);

  const activePost = slug ? posts.find((p) => ((p as any).slug || p.id).toLowerCase() === slug || p.id.toLowerCase() === slug) : undefined;
  const activePaper: SyllabusPaper | undefined = activePost?.papers?.[selectedPaperIndex] || activePost?.papers?.[0];

  // Dynamic Syllabus Post SEO & Structured Schema
  useEffect(() => {
    if (activePost) {
      setPageSEO({
        title: lang === 'np'
          ? `${activePost.nameNp} (${activePost.name}) पाठ्यक्रम, परीक्षा योजना तथा संक्षिप्त नोटहरू – SarkariSajha`
          : `${activePost.name} (${activePost.level}) Official PSC Syllabus & Study Guide – SarkariSajha`,
        description: `Official Lok Sewa Aayog curriculum for ${activePost.name} (${activePost.level}). View syllabus papers, key constitutional articles, and revision digests.`,
        canonicalUrl: `${window.location.origin}/syllabus/${(activePost as any).slug || activePost.id}`
      });
      setSyllabusSchema(activePost);
      setBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Syllabus', path: '/syllabus' },
        { name: activePost.name, path: `/syllabus/${(activePost as any).slug || activePost.id}` }
      ]);
    }
  }, [activePost, lang]);

  // Filter chapters based on search query
  const filteredChapters = (activePaper?.chapters || []).filter(c => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const titleMatch = c.title.toLowerCase().includes(q) || c.titleNp.includes(q);
    const summaryMatch = c.summaryNotesEn.toLowerCase().includes(q) || c.summaryNotesNp.includes(q);
    const topicMatch = c.topics.some(t => t.title.toLowerCase().includes(q) || t.titleNp.includes(q));
    return titleMatch || summaryMatch || topicMatch;
  });

  const isPro = subscription?.tier === 'pro' || subscription?.tier === 'yearly_pro';

  const handleDownloadNotes = (chapter: SyllabusChapter) => {
    if (!isPro) {
      if (onOpenUpgrade) onOpenUpgrade();
      return;
    }

    // Generate downloadable study text
    const textContent = `=====================================================
SARKARISAJHA - LOK SEWA REVISION DIGEST
Post: ${activePost?.name} (${activePost?.nameNp})
Paper: ${activePaper?.name}
Chapter: ${chapter.title} (${chapter.titleNp})
=====================================================

OVERVIEW & CONSTITUTIONAL FRAMEWORK:
${chapter.summaryNotesEn}

नेपाली सारंश:
${chapter.summaryNotesNp}

KEY STATUTORY / LEGAL CITATIONS:
${(chapter.keyArticles || []).map(a => `• ${a}`).join('\n')}

TOPIC BREAKDOWN & STUDY POINTS:
${chapter.topics.map(t => `
--- ${t.title} (${t.titleNp}) ---
${t.keyPoints.map(p => `• ${p}`).join('\n')}
${t.statutoryCitations ? 'Citations: ' + t.statutoryCitations.join(', ') : ''}
`).join('\n')}

Downloaded from SarkariSajha Exam Portal: ${new Date().toLocaleDateString()}
`;

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SarkariSajha_${activePost?.code}_${chapter.title.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadSuccess(chapter.id);
    setTimeout(() => setDownloadSuccess(null), 3500);
  };


  const tr = L(lang);
  const np = lang === 'np';
  const [openPapers, setOpenPapers] = useState<Record<string, boolean>>({});
  const q = searchQuery.trim().toLowerCase();
  const chapterMatches = (c: SyllabusChapter) =>
    !q ||
    c.title.toLowerCase().includes(q) ||
    c.titleNp.includes(q) ||
    c.topics.some((t) => t.title.toLowerCase().includes(q) || (t.titleNp || '').includes(q) || (t.keyPoints || []).some((k) => k.toLowerCase().includes(q)));

  const modeLabel = (p: SyllabusPaper) =>
    p.paperType === 'objective_mcq' ? tr('MCQ', 'वस्तुगत') : p.paperType === 'practical' ? tr('Practical', 'प्रयोगात्मक') : tr('Written', 'विषयगत');

  const ORG_SHORT = (o = '') =>
    /teacher service/i.test(o) ? 'TSC' : /police/i.test(o) ? tr('Nepal Police', 'नेपाल प्रहरी') : /rastra bank|nrb/i.test(o) ? 'NRB' : /public service/i.test(o) ? tr('Lok Sewa (PSC)', 'लोक सेवा') : o;
  const listQ = searchQuery.trim().toLowerCase();
  const visiblePosts = posts.filter(
    (p) =>
      !listQ ||
      [p.name, p.nameNp, (p as any).shortName, (p as any).shortNameNp, p.organization, p.level].some((v) => String(v || '').toLowerCase().includes(listQ)),
  );

  // Question-bank tests and the learner's own attempts for this exam (only on a signed-in exam page).
  const examSlug = activePost ? String((activePost as any).slug || activePost.id).toLowerCase() : '';
  const practice = usePractice(examSlug, !!activePost && signedIn);
  const openQuizBank = (e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
    e?.preventDefault();
    window.history.pushState({ tab: 'quizzes' }, '', `/quiz/${examSlug}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const backButton = (
    <button
      onClick={backToList}
      className="self-start inline-flex items-center gap-1.5 h-11 pl-3 pr-4 rounded-full bg-white dark:bg-slate-900 border-2 border-ink dark:border-slate-300 text-[13.5px] font-semibold text-ink dark:text-white hover:bg-sky-50 dark:hover:bg-slate-800 transition"
    >
      <ChevronRight className="w-4 h-4 rotate-180" />
      {tr('All exams', 'सबै परीक्षा')}
    </button>
  );

  const searchBox = (placeholder: string, label: string) => (
    <label className="flex items-center gap-2 h-12 pl-4 pr-1.5 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 focus-within:border-ink dark:focus-within:border-slate-300 w-full sm:max-w-[420px] lg:w-80 shrink-0 transition">
      <Search className="w-4 h-4 text-[#98a2b3] shrink-0" />
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-ink dark:text-white placeholder:text-[#98a2b3] focus:outline-none"
      />
      <button
        type="button"
        onClick={toggleListening}
        aria-label={tr('Voice search', 'बोलेर खोज्नुहोस्')}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition ${isListening ? 'bg-rose-500 text-white' : 'text-[#667085] hover:bg-sky-50 dark:hover:bg-slate-800'}`}
      >
        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
      </button>
    </label>
  );

  // ----- Loading / empty
  if (loading && posts.length === 0) {
    return (
      <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0" aria-busy="true" aria-label={tr('Loading syllabus', 'पाठ्यक्रम लोड हुँदैछ')}>
        <div className="h-12 w-72 rounded-2xl bg-white/70 dark:bg-slate-800 animate-pulse" />
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[330px] rounded-[26px] bg-white/80 dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
        <h1 className={H1.replace('lg:text-[56px]', 'lg:text-[48px]')}>{tr('Syllabus & papers', 'पाठ्यक्रम र पत्रहरू')}</h1>
        <div className="rc-paper px-6 py-10 text-center flex flex-col items-center gap-2">
          <Character pose="read" size={132} className="ss-ch-pop" />
          <p className="rc-hand text-[20px] text-ink dark:text-white">{tr('Syllabus coming soon', 'पाठ्यक्रम छिट्टै आउँदैछ')}</p>
        </div>
      </div>
    );
  }

  // ----- Exam page (/syllabus/:exam)
  if (slug) {
    if (!activePost) {
      return (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <Character pose="search" size={140} className="ss-ch-pop" />
          <p className="rc-hand text-[20px] text-ink dark:text-white">{tr('Exam not found', 'परीक्षा भेटिएन')}</p>
          <button onClick={backToList} className="sy-practise">
            {tr('See all exams', 'सबै परीक्षा हेर्नुहोस्')}
          </button>
        </div>
      );
    }
    if (!signedIn) {
      const nm = lang === 'np' ? ((activePost as any).shortNameNp || activePost.nameNp) : ((activePost as any).shortName || activePost.name);
      return (
        <div className="flex flex-col gap-4 pt-5 sm:pt-7 pb-6 min-w-0">
          {backButton}
          <SignInGate
            lang={lang}
            onOpenAuth={onOpenAuth}
            authChecked={authChecked}
            art={`/illustrations/exams/${(activePost as any).slug || activePost.id}.svg`}
            title={`Sign in to see the full ${nm} syllabus`}
            titleNp={`${nm} को पूरा पाठ्यक्रम हेर्न लगइन गर्नुहोस्`}
          />
        </div>
      );
    }

    const facts = examFacts(activePost);
    const papers = activePost.papers || [];
    const maxMinutes = Math.max(1, ...papers.map((p) => Number(p.timeDurationMinutes) || 0));
    const desc = np ? activePost.descriptionNp || activePost.description : activePost.description;
    // Units with at least one attempt, out of units that have a test.
    let unitsWithTests = 0, unitsTried = 0;
    for (const p of papers) for (const c of p.chapters) {
      const u = practice.unit(p.id, c.title);
      if (u?.subjectSets.length) { unitsWithTests++; if (u.progress) unitsTried++; }
    }
    const coach =
      unitsTried > 0
        ? {
            pose: 'cheer' as const,
            text: tr(`You have practised ${unitsTried} of ${unitsWithTests} subjects. Keep going!`, `${num(unitsWithTests, lang)} मध्ये ${num(unitsTried, lang)} विषय अभ्यास गर्नुभयो। जारी राख्नुहोस्!`),
          }
        : {
            pose: 'read' as const,
            text: tr('Open a paper, pick a subject, then press Practise.', 'एउटा पत्र खोल्नुहोस्, विषय छान्नुहोस्, अनि अभ्यास थिच्नुहोस्।'),
          };

    return (
      <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between min-w-0">
          {backButton}
          {searchBox(tr('Search a topic in this exam…', 'यस परीक्षाको विषय खोज्नुहोस्…'), tr('Search a topic', 'विषय खोज्नुहोस्'))}
        </div>

        {/* Hero: the exam on a taped sheet of paper */}
        <section className="rc-paper rc-pop mt-2 p-5 sm:p-7 sm:pr-[260px] flex flex-col gap-4 min-w-0">
          <span className="rc-tape" style={{ ['--tape' as any]: TINTS[((Number((activePost as any).rank) || 1) - 1) % TINTS.length].bg }} aria-hidden="true" />
          <img
            src={`/illustrations/exams/${(activePost as any).slug || activePost.id}.svg`}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="ss-float self-center -mt-1 -mb-2 w-[124px] h-[124px] sm:absolute sm:m-0 sm:right-6 sm:top-1/2 sm:-translate-y-1/2 sm:w-[230px] sm:h-[230px] pointer-events-none"
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
          />
          <div className="flex flex-col gap-1.5 min-w-0">
            <span className="self-start inline-flex items-center h-7 px-3 rounded-full bg-ink text-white dark:bg-white dark:text-ink text-[12px] font-bold">
              {ORG_SHORT(activePost.organization)}
            </span>
            <h1 className="font-display font-semibold text-[28px] sm:text-[36px] leading-[1.1] tracking-[-0.02em] text-ink dark:text-white break-words">
              {np ? activePost.nameNp || activePost.name : activePost.name}
            </h1>
            {!np && activePost.nameNp ? <p className="text-[16px] text-slate-600 dark:text-slate-300">{activePost.nameNp}</p> : null}
            <p className="text-[13.5px] text-slate-600 dark:text-slate-300">{[activePost.service, activePost.level].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <FactChip icon={<FileText className="w-3.5 h-3.5 text-ink" />} tint={TINTS[0].bg} value={num(facts.papers, lang)} label={tr(facts.papers === 1 ? 'paper' : 'papers', 'पत्र')} />
            {facts.marks > 0 && <FactChip icon={<Award className="w-3.5 h-3.5 text-ink" />} tint={TINTS[1].bg} value={num(facts.marks, lang)} label={tr('marks', 'अंक')} title={tr('All papers added together', 'सबै पत्रको जम्मा')} />}
            {facts.minutes > 0 && <FactChip icon={<Clock className="w-3.5 h-3.5 text-ink" />} tint={TINTS[2].bg} value={durationText(facts.minutes, lang)} label="" title={tr('Total exam time', 'जम्मा परीक्षा समय')} />}
            <FactChip icon={<Layers className="w-3.5 h-3.5 text-ink" />} tint={TINTS[3].bg} value={num(facts.units, lang)} label={tr('subjects', 'विषय')} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {activePost.officialSourceUrl && (
              <a
                href={activePost.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] text-[13.5px] font-semibold text-[#1f6fb2] dark:text-sky-300 hover:underline"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                {tr('Official syllabus (PDF)', 'आधिकारिक पाठ्यक्रम (PDF)')}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {practice.hasBank && (
              <a href={`/quiz/${examSlug}`} onClick={openQuizBank} className="inline-flex items-center gap-1.5 min-h-[44px] text-[13.5px] font-semibold text-ink dark:text-white hover:underline">
                <Target className="w-4 h-4 text-[#f97316]" />
                {tr('All practice tests', 'सबै अभ्यास परीक्षा')}
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          {desc && (
            <details className="group">
              <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 min-h-[40px] text-[13.5px] font-semibold text-slate-700 dark:text-slate-200">
                <ChevronDown className="w-4 h-4 transition group-open:rotate-180" />
                {tr('About this exam', 'यो परीक्षाबारे')}
              </summary>
              <p className="mt-1 text-[14px] leading-relaxed text-slate-700 dark:text-slate-300 max-w-[52rem]">{desc}</p>
            </details>
          )}
        </section>

        <div className="max-w-[640px]"><Coach pose={coach.pose} text={coach.text} /></div>

        {/* The road: exam stages */}
        {!!activePost.examStages?.length && !q && (
          <section className="rounded-[26px] bg-white dark:bg-slate-900 border-[1.5px] border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
            <h2 className="font-display font-semibold text-[20px] text-ink dark:text-white">
              {tr('Your road to the job', 'जागिरसम्मको बाटो')}
            </h2>
            <StagePath stages={activePost.examStages} lang={lang} />
          </section>
        )}

        <h2 className="font-display font-semibold text-[22px] text-ink dark:text-white mt-1">
          {q ? tr('Matching subjects', 'मिल्ने विषयहरू') : tr('Papers and what to study', 'पत्र र पढ्नुपर्ने विषय')}
        </h2>

        {papers.map((paper, pi) => {
          const chapters = paper.chapters.filter(chapterMatches);
          const open = q ? chapters.length > 0 : openPapers[paper.id] ?? pi === 0;
          if (q && chapters.length === 0) return null;
          const pattern = np ? paper.questionPatternNp || paper.questionPattern : paper.questionPattern;
          const tint = TINTS[pi % TINTS.length];
          const passPct = paper.fullMarks && paper.passMarks ? Math.round((paper.passMarks / paper.fullMarks) * 100) : 0;
          const triedHere = paper.chapters.filter((c) => practice.unit(paper.id, c.title)?.progress).length;
          return (
            <section key={paper.id} className="sy-paper" data-open={open}>
              <button
                onClick={() => setOpenPapers((o) => ({ ...o, [paper.id]: !open }))}
                aria-expanded={open}
                className="w-full text-left px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-3 text-ink dark:text-white"
              >
                <span className="flex items-center gap-3 sm:gap-4 w-full min-w-0">
                  <span className="sy-roman" style={{ background: tint.bg }} aria-hidden="true">
                    {ROMAN[pi] || num(pi + 1, lang)}
                  </span>
                  <span className="flex-1 min-w-0 font-display font-semibold text-[16.5px] sm:text-[19px] leading-snug break-words">{np ? paper.nameNp || paper.name : paper.name}</span>
                  <ChevronDown className={`w-5 h-5 shrink-0 text-slate-500 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </span>
                <span className="flex items-center gap-4 w-full min-w-0 sm:pl-[64px]">
                  <span className="flex-1 min-w-0 flex flex-col gap-2.5">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center h-6 px-2.5 rounded-full font-semibold text-ink" style={{ background: tint.bg }}>{modeLabel(paper)}</span>
                      <span>{num(paper.chapters.length, lang)} {tr(paper.chapters.length === 1 ? 'subject' : 'subjects', 'विषय')}</span>
                      {triedHere > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {tr(`${triedHere} practised`, `${num(triedHere, lang)} अभ्यास गरियो`)}
                        </span>
                      )}
                    </span>
                    {paper.timeDurationMinutes ? (
                      <span className="flex items-center gap-2 max-w-[360px]">
                        <Clock className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
                        <GrowBar value={(paper.timeDurationMinutes / maxMinutes) * 100} color={tint.ink} className="flex-1 min-w-[48px]" />
                        <span className="text-[12.5px] font-semibold whitespace-nowrap">{durationText(paper.timeDurationMinutes, lang)}</span>
                      </span>
                    ) : null}
                  </span>
                  {paper.fullMarks ? (
                    <span className="flex flex-col items-center gap-0.5 shrink-0">
                      <SketchRing
                        value={passPct || 100}
                        size={72}
                        color={tint.ink}
                        label={paper.passMarks ? tr(`${paper.fullMarks} marks, pass ${paper.passMarks}`, `${paper.fullMarks} अंक, उत्तीर्ण ${paper.passMarks}`) : tr(`${paper.fullMarks} marks`, `${paper.fullMarks} अंक`)}
                      >
                        <span className="flex flex-col items-center leading-none">
                          <span className="rc-big text-[19px]">{num(paper.fullMarks, lang)}</span>
                          <span className="text-[10.5px] mt-0.5 text-slate-600 dark:text-slate-300">{tr('marks', 'अंक')}</span>
                        </span>
                      </SketchRing>
                      {paper.passMarks ? <span className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">{tr('pass', 'पास')} {num(paper.passMarks, lang)}</span> : null}
                    </span>
                  ) : null}
                </span>
              </button>
              {open && (
                <div className="px-3 sm:px-6 pb-4 flex flex-col gap-2 min-w-0">
                  {pattern && (
                    <details className="rounded-2xl bg-sky-50 dark:bg-white/5 px-4 py-1">
                      <summary className="cursor-pointer list-none flex items-center gap-2 min-h-[40px] text-[13.5px] font-semibold text-ink dark:text-white">
                        <HelpCircle className="w-4 h-4 text-[#3b8fd6]" />
                        {tr('How the questions come', 'प्रश्न कसरी आउँछ')}
                      </summary>
                      <p className="pb-3 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">{pattern}</p>
                    </details>
                  )}
                  <ul className="flex flex-col min-w-0">
                    {chapters.map((c, ci) => {
                      const expanded = q ? true : expandedChapterId === c.id;
                      const note = np ? c.summaryNotesNp || c.summaryNotesEn : c.summaryNotesEn || c.summaryNotesNp;
                      const u = practice.unit(paper.id, c.title);
                      const next = practice.nextSet(u);
                      const share = c.weightageMarks && paper.fullMarks ? Math.round((c.weightageMarks / paper.fullMarks) * 100) : 0;
                      return (
                        <li key={c.id} className="sy-unit">
                          <button
                            onClick={() => setExpandedChapterId(expanded ? null : c.id)}
                            aria-expanded={expanded}
                            className="w-full text-left flex items-center gap-3 py-3 px-1 min-h-[56px] min-w-0"
                          >
                            <span className={`sy-tick ${u?.progress ? 'done' : ''}`} aria-label={u?.progress ? tr('Practised', 'अभ्यास गरियो') : undefined}>
                              {u?.progress ? <Check className="w-4 h-4" strokeWidth={3.5} /> : num(c.chapterNumber || ci + 1, lang)}
                            </span>
                            <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                              <span className="text-[14.5px] font-semibold leading-snug text-ink dark:text-slate-100 break-words">
                                {np ? c.titleNp || c.title : c.title}
                              </span>
                              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500 dark:text-slate-400">
                                {c.topics.length ? <span>{num(c.topics.length, lang)} {tr(c.topics.length === 1 ? 'topic' : 'topics', 'शीर्षक')}</span> : null}
                                {u?.progress && (
                                  <span className={`font-semibold ${u.progress.best >= 70 ? 'text-emerald-700 dark:text-emerald-400' : u.progress.best >= 40 ? 'text-amber-700 dark:text-amber-400' : 'text-rose-700 dark:text-rose-400'}`}>
                                    {tr('best', 'उत्कृष्ट')} {num(u.progress.best, lang)}%
                                  </span>
                                )}
                              </span>
                              {share > 0 && (
                                <span className="sy-weight max-w-[360px]">
                                  <GrowBar
                                    value={share}
                                    color={tint.ink}
                                    label={tr(`${c.weightageMarks} of ${paper.fullMarks} marks`, `${paper.fullMarks} मध्ये ${c.weightageMarks} अंक`)}
                                  />
                                  <span className="text-[12px] font-semibold text-ink dark:text-white whitespace-nowrap">
                                    {num(c.weightageMarks || 0, lang)} {tr('marks', 'अंक')}
                                  </span>
                                </span>
                              )}
                            </span>
                            <ChevronDown className={`w-4 h-4 shrink-0 text-slate-500 transition ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                          </button>
                          {expanded && (
                            <div className="pl-3 sm:pl-[44px] pr-1 pb-4 flex flex-col gap-3 min-w-0">
                              {note && <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">{note}</p>}
                              {!!c.topics.length && (
                                <ul className="flex flex-col gap-2.5">
                                  {c.topics.map((t) => {
                                    const pts = np ? (t.keyPointsNp?.length ? t.keyPointsNp : t.keyPoints) : t.keyPoints?.length ? t.keyPoints : t.keyPointsNp || [];
                                    return (
                                      <li key={t.id} className="sy-topic min-w-0">
                                        <p className="text-[13.5px] font-semibold text-ink dark:text-white break-words">{np ? t.titleNp || t.title : t.title}</p>
                                        {!!pts?.length && (
                                          <ul className="mt-1 flex flex-col gap-1">
                                            {pts.map((pt, k) => (
                                              <li key={k} className="flex gap-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 break-words">
                                                <span className="mt-[8px] w-1 h-1 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                                                <span className="min-w-0">{pt}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                {next && onLaunchQuiz && (
                                  <button onClick={() => onLaunchQuiz(next.id)} className="sy-practise">
                                    <Sparkles className="w-4 h-4" />
                                    {u?.progress ? tr('Practise again', 'फेरि अभ्यास') : tr('Practise this subject', 'यो विषय अभ्यास गर्नुहोस्')}
                                    {next.totalQuestions ? <span className="font-normal opacity-90">· {num(next.totalQuestions, lang)} {tr('Q', 'प्रश्न')}</span> : null}
                                  </button>
                                )}
                                {c.practiceQuizSetId && onLaunchQuiz && (
                                  <button onClick={() => onLaunchQuiz(c.practiceQuizSetId || '')} className="sy-ghost">
                                    {tr('Practice this unit', 'यो एकाइ अभ्यास')}
                                  </button>
                                )}
                                {practice.hasBank && !next && (
                                  <a href={`/quiz/${examSlug}`} onClick={openQuizBank} className="sy-ghost">
                                    <Target className="w-4 h-4" />
                                    {tr('Practice tests for this exam', 'यो परीक्षाका अभ्यास')}
                                  </a>
                                )}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
        {q && papers.every((p) => p.chapters.filter(chapterMatches).length === 0) && (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Character pose="search" size={110} />
            <p className="rc-hand text-[19px] text-ink dark:text-white">{tr('No topic matches that search.', 'खोजसँग मिल्ने विषय भेटिएन।')}</p>
          </div>
        )}
        {activePost.verifiedAt && (
          <p className="text-[12px] text-[#98a2b3]">
            {tr(`Checked against the official syllabus on ${activePost.verifiedAt}. Always confirm with the commission before the exam.`, `आधिकारिक पाठ्यक्रमसँग ${activePost.verifiedAt} मा मिलाइएको। परीक्षाअघि आयोगसँग पुष्टि गर्नुहोस्।`)}
          </p>
        )}
      </div>
    );
  }

  // ----- Exam list (/syllabus)
  return (
    <div className="flex flex-col gap-6 pt-5 sm:pt-7 pb-6 min-w-0">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className={H1.replace('lg:text-[56px]', 'lg:text-[48px]')}>
            {tr('Syllabus for the ', 'सबैभन्दा धेरै दिइने ')}
            <span className="marker">{tr('top 10 exams', 'शीर्ष १० परीक्षा')}</span>
          </h1>
          <p className="max-w-[40rem] text-[15px] leading-relaxed text-ink-soft">
            {tr(
              'Official syllabi from PSC, TSC, Nepal Police and Nepal Rastra Bank — every paper, unit and topic, in English and Nepali.',
              'लोक सेवा, शिक्षक सेवा, नेपाल प्रहरी र राष्ट्र बैंकको आधिकारिक पाठ्यक्रम — हरेक पत्र, एकाइ र विषय, नेपाली र अंग्रेजीमा।',
            )}
          </p>
        </div>
        {searchBox(tr('Search an exam…', 'परीक्षा खोज्नुहोस्…'), tr('Search an exam', 'परीक्षा खोज्नुहोस्'))}
      </header>

      <div className="max-w-[640px]"><Coach pose="search" text={tr('Pick your exam. I will show you what to study, paper by paper.', 'आफ्नो परीक्षा छान्नुहोस्। के पढ्ने, पत्र-पत्र गरी म देखाउँछु।')} /></div>

      <div className="grid gap-5 sm:gap-6 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {visiblePosts.map((p, i) => {
          const pslug = (p as any).slug || p.id;
          const f = examFacts(p);
          const tint = TINTS[i % TINTS.length];
          return (
            <a
              key={p.id}
              href={`/syllabus/${pslug}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                openExam(p);
              }}
              className="sy-card group"
            >
              <div className="sy-card-art" style={{ backgroundColor: tint.bg }}>
                <span className="sy-sticker left-3 top-3">{ORG_SHORT(p.organization)}</span>
                <span className="sy-rank" aria-label={tr(`Rank ${i + 1}`, `क्रम ${num(i + 1, lang)}`)}>
                  {num(i + 1, lang)}
                </span>
                <img
                  src={`/illustrations/exams/${pslug}.svg`}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')}
                />
              </div>
              <div className="flex flex-col gap-1 px-[18px] pt-4 pb-4 flex-1 min-w-0">
                <span className="font-display font-semibold text-[20px] leading-tight text-ink dark:text-white">
                  {np ? (p as any).shortNameNp || p.nameNp : (p as any).shortName || p.name}
                </span>
                <span className="text-[13.5px] text-slate-600 dark:text-slate-300">{np ? (p as any).shortName || p.name : (p as any).shortNameNp || p.nameNp}</span>
                <div className="flex flex-wrap gap-1.5 pt-3">
                  <FactChip icon={<FileText className="w-3 h-3 text-ink" />} tint={tint.bg} value={num(f.papers, lang)} label={tr(f.papers === 1 ? 'paper' : 'papers', 'पत्र')} />
                  {f.marks > 0 && <FactChip icon={<Award className="w-3 h-3 text-ink" />} tint={tint.bg} value={num(f.marks, lang)} label={tr('marks', 'अंक')} />}
                  {f.minutes > 0 && <FactChip icon={<Clock className="w-3 h-3 text-ink" />} tint={tint.bg} value={durationText(f.minutes, lang)} label="" title={tr('Total exam time', 'जम्मा परीक्षा समय')} />}
                </div>
                <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-slate-500 dark:text-slate-400 line-clamp-1">{num(f.topics, lang)} {tr('topics', 'शीर्षक')}</span>
                  <span className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-ink text-white dark:bg-white dark:text-ink text-[13.5px] font-semibold group-hover:gap-2.5 transition-all">
                    {tr('Open', 'खोल्नुहोस्')} <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </a>
          );
        })}
      </div>
      {visiblePosts.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Character pose="search" size={110} />
          <p className="rc-hand text-[19px] text-ink dark:text-white">{tr('No exam matches that search.', 'खोजसँग मिल्ने परीक्षा भेटिएन।')}</p>
        </div>
      )}
    </div>
  );
}
