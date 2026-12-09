import React, { useState, useEffect } from 'react';
import { Character } from './characters/Character';
import { SignInGate } from './SignInGate';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Search,
  Mic,
  MicOff,
  Sparkles,
  ArrowRight,
  Download,
  GraduationCap,
  Award,
  Layers,
  ChevronDown,
  ChevronRight,
  Lock,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { SyllabusPost, SyllabusPaper, SyllabusChapter, Language, UserSubscription } from '../types';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { setPageSEO, setSyllabusSchema, setBreadcrumbSchema } from '../utils/seo';
import { num, L, H1 } from '../utils/ui';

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
  const PAPER_TINTS = ['#cfe4ff', '#c9f3e1', '#ffe0c7', '#ffd6e3', '#e3f7c4', '#d9effd'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const [openPapers, setOpenPapers] = useState<Record<string, boolean>>({});
  const q = searchQuery.trim().toLowerCase();
  const chapterMatches = (c: SyllabusChapter) =>
    !q ||
    c.title.toLowerCase().includes(q) ||
    c.titleNp.includes(q) ||
    c.topics.some((t) => t.title.toLowerCase().includes(q) || (t.titleNp || '').includes(q) || (t.keyPoints || []).some((k) => k.toLowerCase().includes(q)));

  const modeLabel = (p: SyllabusPaper) =>
    p.paperType === 'objective_mcq' ? tr('MCQ', 'वस्तुगत') : p.paperType === 'practical' ? tr('Practical', 'प्रयोगात्मक') : tr('Subjective', 'विषयगत');
  const duration = (m: number) => (m >= 60 ? tr(`${m / 60} hr`, `${num(m / 60, lang)} घण्टा`) : tr(`${m} min`, `${num(m, lang)} मिनेट`));

  const ORG_SHORT = (o = '') =>
    /teacher service/i.test(o) ? 'TSC' : /police/i.test(o) ? tr('Nepal Police', 'नेपाल प्रहरी') : /rastra bank|nrb/i.test(o) ? 'NRB' : /public service/i.test(o) ? tr('Lok Sewa (PSC)', 'लोक सेवा') : o;
  const topicCount = (p: SyllabusPost) => (p.papers || []).reduce((n, pp) => n + pp.chapters.reduce((m, c) => m + (c.topics?.length || 0), 0), 0);
  const listQ = searchQuery.trim().toLowerCase();
  const visiblePosts = posts.filter(
    (p) =>
      !listQ ||
      [p.name, p.nameNp, (p as any).shortName, (p as any).shortNameNp, p.organization, p.level].some((v) => String(v || '').toLowerCase().includes(listQ)),
  );

  const searchBox = (placeholder: string, label: string) => (
    <label className="flex items-center gap-2 h-11 pl-4 pr-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 w-full sm:max-w-[420px] lg:w-80 shrink-0">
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
        className={`w-8 h-8 rounded-full flex items-center justify-center transition ${isListening ? 'bg-rose-500 text-white' : 'text-[#667085] hover:bg-sky-50'}`}
      >
        {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
      </button>
    </label>
  );

  // ----- Loading / empty
  if (loading && posts.length === 0) {
    return (
      <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0" aria-busy="true" aria-label={tr('Loading syllabus', 'पाठ्यक्रम लोड हुँदैछ')}>
        <div className="h-12 w-72 rounded-2xl bg-white/70 dark:bg-slate-800 animate-pulse" />
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[300px] rounded-[24px] bg-white/80 dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
        <h1 className={H1.replace('lg:text-[56px]', 'lg:text-[48px]')}>{tr('Syllabus & papers', 'पाठ्यक्रम र पत्रहरू')}</h1>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-6 py-10 text-center flex flex-col items-center gap-2">
          <Character pose="read" size={132} className="ss-ch-pop" />
          <p className="font-semibold text-ink dark:text-white">{tr('Syllabus coming soon', 'पाठ्यक्रम छिट्टै आउँदैछ')}</p>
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
          <p className="font-semibold text-ink dark:text-white">{tr('Exam not found', 'परीक्षा भेटिएन')}</p>
          <button onClick={backToList} className="h-10 px-5 rounded-full bg-ink text-white text-sm">
            {tr('See all exams', 'सबै परीक्षा हेर्नुहोस्')}
          </button>
        </div>
      );
    }
    if (!signedIn) {
      const nm = lang === 'np' ? ((activePost as any).shortNameNp || activePost.nameNp) : ((activePost as any).shortName || activePost.name);
      return (
        <div className="flex flex-col gap-4 pt-5 sm:pt-7 pb-6 min-w-0">
          <button
            onClick={backToList}
            className="self-start inline-flex items-center gap-1.5 h-10 pl-3 pr-4 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] text-ink dark:text-white hover:bg-sky-50 transition"
          >
            <ChevronRight className="w-4 h-4 rotate-180" />
            {tr('All exams', 'सबै परीक्षा')}
          </button>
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
    return (
      <div className="flex flex-col gap-4 pt-5 sm:pt-7 pb-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between min-w-0">
          <button
            onClick={backToList}
            className="self-start inline-flex items-center gap-1.5 h-10 pl-3 pr-4 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[13px] text-ink dark:text-white hover:bg-sky-50 transition"
          >
            <ChevronRight className="w-4 h-4 rotate-180" />
            {tr('All exams', 'सबै परीक्षा')}
          </button>
          {searchBox(tr('Search a topic in this exam…', 'यस परीक्षाको विषय खोज्नुहोस्…'), tr('Search a topic', 'विषय खोज्नुहोस्'))}
        </div>
        <div className="flex flex-col gap-3">
          {activePost && (
            <section className="ss-hero p-5 sm:p-7 sm:pr-[250px] flex flex-col gap-3 min-w-0 relative">
              <img
                src={`/illustrations/exams/${(activePost as any).slug || activePost.id}.svg`}
                alt=""
                aria-hidden="true"
                className="ss-float self-center -mt-2 -mb-3 w-[150px] h-[150px] sm:absolute sm:m-0 sm:right-5 sm:top-1/2 sm:-translate-y-1/2 sm:w-[220px] sm:h-[220px] pointer-events-none"
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
              />
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[12px] font-semibold uppercase tracking-wide text-sky-500">{activePost.organization}</span>
                <h2 className="font-display font-semibold text-[22px] sm:text-[26px] leading-tight text-ink dark:text-white break-words">
                  {np ? activePost.nameNp || activePost.name : activePost.name}
                  {!np && activePost.nameNp ? <span className="ml-2 text-[16px] font-normal text-ink-soft">{activePost.nameNp}</span> : null}
                </h2>
                <p className="text-[13px] text-[#667085]">{[activePost.service, activePost.level].filter(Boolean).join(' · ')}</p>
              </div>
              {(np ? activePost.descriptionNp || activePost.description : activePost.description) && (
                <p className="text-[14px] leading-relaxed text-ink-soft max-w-[52rem]">{np ? activePost.descriptionNp || activePost.description : activePost.description}</p>
              )}
              {!!activePost.examStages?.length && (
                <ol className="flex flex-wrap gap-2" aria-label={tr('Exam stages', 'परीक्षाका चरण')}>
                  {activePost.examStages.map((st, i) => (
                    <li key={i} className="flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-slate-700 text-[12.5px] text-ink dark:text-slate-200">
                      <span className="w-6 h-6 rounded-full bg-ink text-white dark:bg-sky-400 dark:text-ink flex items-center justify-center text-[11px] font-semibold">{num(i + 1, lang)}</span>
                      <span className="whitespace-nowrap">{np ? st.nameNp || st.name : st.name}</span>
                      {st.fullMarks ? <span className="text-[#667085] whitespace-nowrap">· {num(st.fullMarks, lang)} {tr('marks', 'अंक')}</span> : null}
                    </li>
                  ))}
                </ol>
              )}
              {activePost.officialSourceUrl && (
                <a
                  href={activePost.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1f6fb2] dark:text-sky-300 hover:underline"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {activePost.officialSourceName || tr('Official syllabus', 'आधिकारिक पाठ्यक्रम')}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </section>
          )}
          {(activePost?.papers || []).map((paper, pi) => {
            const chapters = paper.chapters.filter(chapterMatches);
            const open = q ? chapters.length > 0 : openPapers[paper.id] ?? pi === 0;
            if (q && chapters.length === 0) return null;
            const pattern = np ? paper.questionPatternNp || paper.questionPattern : paper.questionPattern;
            return (
              <section key={paper.id} className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-w-0">
                <button
                  onClick={() => setOpenPapers((o) => ({ ...o, [paper.id]: !open }))}
                  aria-expanded={open}
                  className="w-full text-left px-4 sm:px-[22px] py-4 sm:py-[18px] flex items-center gap-3 sm:gap-3.5 text-ink dark:text-white"
                >
                  <span
                    className="w-11 h-11 flex-none rounded-[14px] flex items-center justify-center font-display font-semibold text-ink"
                    style={{ background: PAPER_TINTS[pi % PAPER_TINTS.length] }}
                  >
                    {ROMAN[pi] || num(pi + 1, lang)}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-[15px] break-words">{np ? paper.nameNp || paper.name : paper.name}</span>
                    <span className="block text-[12.5px] text-[#667085] mt-0.5">
                      {[
                        modeLabel(paper),
                        paper.timeDurationMinutes ? duration(paper.timeDurationMinutes) : '',
                        paper.fullMarks ? `${num(paper.fullMarks, lang)} ${tr('marks', 'अंक')}` : '',
                        paper.passMarks ? `${tr('pass', 'उत्तीर्ण')} ${num(paper.passMarks, lang)}` : '',
                        `${num(paper.chapters.length, lang)} ${tr('units', 'एकाइ')}`
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="text-lg text-ink-soft w-5 text-center" aria-hidden="true">
                    {open ? '−' : '+'}
                  </span>
                </button>
                {open && (
                  <div className="px-4 sm:px-[22px] pb-3.5">
                    {pattern && (
                      <p className="mb-2 px-3.5 py-2.5 rounded-xl bg-sky-50 dark:bg-white/5 text-[13px] text-ink-soft dark:text-slate-300">
                        <span className="font-semibold text-ink dark:text-white">{tr('Question pattern: ', 'प्रश्नको ढाँचा: ')}</span>
                        {pattern}
                      </p>
                    )}
                    {chapters.map((c) => {
                      const expanded = q ? true : expandedChapterId === c.id;
                      const note = np ? c.summaryNotesNp || c.summaryNotesEn : c.summaryNotesEn || c.summaryNotesNp;
                      return (
                        <div key={c.id} className="border-t border-slate-100 dark:border-slate-800 min-w-0">
                          <button
                            onClick={() => setExpandedChapterId(expanded ? null : c.id)}
                            aria-expanded={expanded}
                            className="w-full text-left flex items-center gap-3 py-3 min-w-0"
                          >
                            {expanded ? <ChevronDown className="w-4 h-4 text-ink-soft shrink-0" /> : <ChevronRight className="w-4 h-4 text-ink-soft shrink-0" />}
                            <span className="flex-1 min-w-0 text-sm text-ink dark:text-slate-100 break-words">
                              {np ? c.titleNp || c.title : c.title}
                              {c.topics.length ? <span className="ml-2 text-[12px] text-[#98a2b3]">{num(c.topics.length, lang)} {tr('topics', 'विषय')}</span> : null}
                            </span>
                            <span className="text-[13px] text-ink-soft whitespace-nowrap">
                              {c.weightageMarks ? `${num(c.weightageMarks, lang)} ${tr('marks', 'अंक')}` : ''}
                            </span>
                          </button>
                          {expanded && (
                            <div className="pl-7 pb-4 flex flex-col gap-3 min-w-0">
                              {note && <p className="text-[13px] leading-relaxed text-ink-soft">{note}</p>}
                              {c.topics.map((t) => {
                                const pts = np ? (t.keyPointsNp?.length ? t.keyPointsNp : t.keyPoints) : t.keyPoints?.length ? t.keyPoints : t.keyPointsNp || [];
                                return (
                                  <div key={t.id} className="min-w-0">
                                    <p className="text-[13.5px] font-semibold text-ink dark:text-white break-words">{np ? t.titleNp || t.title : t.title}</p>
                                    {!!pts?.length && (
                                      <ul className="mt-1 flex flex-col gap-1">
                                        {pts.map((pt, k) => (
                                          <li key={k} className="flex gap-2 text-[13px] leading-relaxed text-ink-soft dark:text-slate-300 break-words">
                                            <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
                                            <span className="min-w-0">{pt}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                );
                              })}
                              {c.practiceQuizSetId && onLaunchQuiz && (
                                <button
                                  onClick={() => onLaunchQuiz(c.practiceQuizSetId || '')}
                                  className="self-start h-[34px] px-3.5 rounded-full border border-[#d0d5dd] bg-white text-[12.5px] text-ink hover:bg-sky-50 transition"
                                >
                                  {tr('Practice this unit', 'यो एकाइ अभ्यास')}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          {q && (activePost?.papers || []).every((p) => p.chapters.filter(chapterMatches).length === 0) && (
            <p className="py-8 text-center text-sm text-[#667085]">{tr('No topic matches that search.', 'खोजसँग मिल्ने विषय भेटिएन।')}</p>
          )}
          {activePost?.verifiedAt && (
            <p className="text-[12px] text-[#98a2b3]">
              {tr(`Checked against the official syllabus on ${activePost.verifiedAt}. Always confirm with the commission before the exam.`, `आधिकारिक पाठ्यक्रमसँग ${activePost.verifiedAt} मा मिलाइएको। परीक्षाअघि आयोगसँग पुष्टि गर्नुहोस्।`)}
            </p>
          )}
        </div>
      </div>
    );
  }

  // ----- Exam list (/syllabus)
  return (
    <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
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

      <div className="grid gap-4 sm:gap-[18px] [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
        {visiblePosts.map((p, i) => {
          const pslug = (p as any).slug || p.id;
          const papersCount = (p.papers || []).length;
          return (
            <a
              key={p.id}
              href={`/syllabus/${pslug}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                openExam(p);
              }}
              className="group flex flex-col rounded-[24px] bg-white dark:bg-slate-900 overflow-hidden shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-16px_rgb(11_18_32/0.28)] transition min-w-0"
            >
              <div
                className="relative h-[172px] flex items-end justify-center overflow-hidden"
                style={{ background: `linear-gradient(180deg, ${PAPER_TINTS[i % PAPER_TINTS.length]}, #ffffff)` }}
              >
                <span className="absolute left-3.5 top-3.5 h-7 px-3 rounded-full bg-white/85 dark:bg-slate-900/70 text-[11.5px] font-semibold text-ink dark:text-white flex items-center">
                  {ORG_SHORT(p.organization)}
                </span>
                <span className="absolute right-3.5 top-3.5 h-7 min-w-7 px-2 rounded-full bg-ink text-white text-[11.5px] font-semibold flex items-center justify-center">
                  #{num(i + 1, lang)}
                </span>
                <img
                  src={`/illustrations/exams/${pslug}.svg`}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="ss-hover-bob h-[190px] w-[190px] translate-y-[18px] group-hover:translate-y-[12px]"
                  onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')}
                />
              </div>
              <div className="flex flex-col gap-1 px-[18px] pt-3.5 pb-4 flex-1 min-w-0">
                <span className="font-display font-semibold text-[18px] leading-tight text-ink dark:text-white">
                  {np ? (p as any).shortNameNp || p.nameNp : (p as any).shortName || p.name}
                </span>
                <span className="text-[13px] text-ink-soft">{np ? (p as any).shortName || p.name : (p as any).shortNameNp || p.nameNp}</span>
                <span className="text-[12.5px] text-[#667085] line-clamp-1">{p.level}</span>
                <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-ink-soft">
                    {num(papersCount, lang)} {tr(papersCount === 1 ? 'paper' : 'papers', 'पत्र')} · {num(topicCount(p), lang)} {tr('topics', 'विषय')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink dark:text-white group-hover:gap-1.5 transition-all">
                    {tr('View', 'हेर्नुहोस्')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </a>
          );
        })}
      </div>
      {visiblePosts.length === 0 && <p className="py-8 text-center text-sm text-[#667085]">{tr('No exam matches that search.', 'खोजसँग मिल्ने परीक्षा भेटिएन।')}</p>}
    </div>
  );
}
