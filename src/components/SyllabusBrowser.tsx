import React, { useState, useEffect } from 'react';
import { Character } from './characters/Character';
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
}

export function SyllabusBrowser({
  lang,
  onLaunchQuiz,
  onOpenSubjective,
  onOpenUpgrade,
  subscription
}: SyllabusBrowserProps) {
  const [posts, setPosts] = useState<SyllabusPost[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string>('');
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
          if (data.length > 0) {
            setSelectedPostId(data[0].id);
          }
        }
      })
      .catch(err => console.error('Error fetching syllabus:', err))
      .finally(() => setLoading(false));
  }, []);

  const activePost = posts.find(p => p.id === selectedPostId) || posts[0];
  const activePaper: SyllabusPaper | undefined = activePost?.papers?.[selectedPaperIndex] || activePost?.papers?.[0];

  // Dynamic Syllabus Post SEO & Structured Schema
  useEffect(() => {
    if (activePost) {
      setPageSEO({
        title: lang === 'np'
          ? `${activePost.nameNp} (${activePost.name}) पाठ्यक्रम, परीक्षा योजना तथा संक्षिप्त नोटहरू – SarkariSajha`
          : `${activePost.name} (${activePost.level}) Official PSC Syllabus & Study Guide – SarkariSajha`,
        description: `Official Lok Sewa Aayog curriculum for ${activePost.name} (${activePost.level}). View syllabus papers, key constitutional articles, and revision digests.`,
        canonicalUrl: `${window.location.origin}/syllabus`
      });
      setSyllabusSchema(activePost);
      setBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Syllabus', path: '/syllabus' },
        { name: activePost.name, path: `/syllabus` }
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
  const PAPER_TINTS = ['#cfe4ff', '#c9f3e1', '#ffe0c7', '#ffd6e3', '#e3f7c4', '#e6d9ff'];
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

  return (
    <div className="flex flex-col gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
      <header className="flex flex-col gap-2">
        <h1 className={H1.replace('lg:text-[56px]', 'lg:text-[48px]')}>{tr('Syllabus & papers', 'पाठ्यक्रम र पत्रहरू')}</h1>
        <p className="max-w-[38rem] text-[15px] leading-relaxed text-ink-soft">
          {tr('Official syllabi for the most-taken exams (PSC, TSC, Nepal Police, NRB), broken down by paper, unit and topic.', 'सबैभन्दा धेरै परीक्षार्थी सहभागी हुने परीक्षाहरूको आधिकारिक पाठ्यक्रम (लोक सेवा, शिक्षक सेवा, नेपाल प्रहरी, राष्ट्र बैंक), पत्र, एकाइ र विषय अनुसार।')}
        </p>
      </header>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between min-w-0">
        <div className="flex gap-2 overflow-x-auto no-scrollbar min-w-0 max-w-full sm:flex-1" role="tablist" aria-label={tr('Exam', 'परीक्षा')}>
          {posts.map((p) => {
            const active = p.id === activePost?.id;
            return (
              <button
                key={p.id}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedPostId(p.id);
                  setSelectedPaperIndex(0);
                  setOpenPapers({});
                }}
                className={`flex-none h-9 px-3.5 rounded-full text-[13px] whitespace-nowrap border transition ${active ? 'bg-sky-600 border-sky-600 text-white' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-300'}`}
              >
                {np ? (p as any).shortNameNp || p.nameNp : (p as any).shortName || p.name}
              </button>
            );
          })}
        </div>
        <label className="flex items-center gap-2 h-10 pl-4 pr-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 w-full sm:w-72 shrink-0">
          <Search className="w-4 h-4 text-[#98a2b3] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr('Search a topic…', 'विषय खोज्नुहोस्…')}
            aria-label={tr('Search a topic', 'विषय खोज्नुहोस्')}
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
      </div>

      {loading && posts.length === 0 ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={tr('Loading syllabus', 'पाठ्यक्रम लोड हुँदैछ')}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-4 sm:px-[22px] py-4 flex items-center gap-3.5 animate-pulse">
              <span className="w-11 h-11 flex-none rounded-xl bg-slate-100 dark:bg-slate-800" />
              <span className="flex-1 min-w-0 flex flex-col gap-2">
                <span className="h-3.5 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
                <span className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
              </span>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-6 py-10 text-center flex flex-col items-center gap-2">
          <Character pose="read" size={132} className="ss-ch-pop" />
          <p className="font-semibold text-ink dark:text-white">{tr('Syllabus coming soon', 'पाठ्यक्रम छिट्टै आउँदैछ')}</p>
          <p className="max-w-md text-sm text-ink-soft">
            {tr('We are adding official PSC syllabi, checked against the commission’s published papers. Meanwhile, each vacancy links to its official notice.', 'लोक सेवा आयोगले प्रकाशित गरेका आधिकारिक पाठ्यक्रम थप्दैछौं। त्यतिन्जेल हरेक विज्ञापनमा आधिकारिक सूचनाको लिङ्क छ।')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {activePost && (
            <section className="ss-hero p-5 sm:p-6 flex flex-col gap-3 min-w-0">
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
      )}
    </div>
  );
}
