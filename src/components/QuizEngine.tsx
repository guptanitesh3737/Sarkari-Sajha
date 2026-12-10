import React, { useState, useEffect, useRef } from 'react';
import { Character } from './characters/Character';
import confetti from 'canvas-confetti';
import {
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  RotateCcw,
  Trophy,
  HelpCircle,
  Loader2,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  BarChart2,
  Bookmark,
  Languages,
  Check,
  Zap,
  Target,
  Sliders,
  Compass,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  BrainCircuit,
  Flag,
  X,
  Minus
} from 'lucide-react';
import { QuizSet, QuizQuestion, QuizAttempt, Language, UserProfile, QuizCategoryItem, ExamProfile } from '../types';
import { t } from '../utils/translations';
import { Leaderboard } from './Leaderboard';
import { QuizBankBrowser } from './QuizBankBrowser';
import { num, L, H1 } from '../utils/ui';
import { tintBand } from '../utils/tints';
import { apiAuthOrLimitMessage } from '../lib/apiErrors';
import { SketchRing, AnswerStrip, Coach, ScoreStamp, coachLine, toneOf } from './dashboard/ReportCard';
import { TimerRing, timerTone } from './quiz/QuizBits';

interface QuizEngineProps {
  quizSets: QuizSet[];
  lang: Language;
  userProfile?: UserProfile;
  onAttemptComplete?: (attempt: QuizAttempt) => void;
  /** The learner's own attempts (ticks / best score on the quiz bank). */
  attempts?: QuizAttempt[];
  initialQuizSetId?: string;
  /** Attempting quizzes needs an account. */
  signedIn?: boolean;
  onOpenAuth?: () => void;
}

export const QuizEngine: React.FC<QuizEngineProps> = ({
  quizSets,
  lang,
  userProfile,
  onAttemptComplete,
  attempts = [],
  initialQuizSetId,
  signedIn = true,
  onOpenAuth,
}) => {
  const [subTab, setSubTab] = useState<'quizzes' | 'ai_drill' | 'leaderboard'>('quizzes');
  const [selectedSet, setSelectedSet] = useState<QuizSet | null>(null);

  // Auto-select initial quiz set if provided
  useEffect(() => {
    if (initialQuizSetId && quizSets.length > 0) {
      const found = quizSets.find(q => q.id === initialQuizSetId);
      if (found) {
        handleStartQuiz(found);
      }
    }
  }, [initialQuizSetId, quizSets]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number | number[] | boolean | string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [quizState, setQuizState] = useState<'idle' | 'running' | 'completed'>('idle');
  const [attemptResult, setAttemptResult] = useState<QuizAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'right' | 'wrong' | 'left'>('all');
  const [leaderboard, setLeaderboard] = useState<QuizAttempt[]>([]);

  // Quiz Engine Options
  const [randomizeQuestions, setRandomizeQuestions] = useState<boolean>(false);
  const [randomizeOptions, setRandomizeOptions] = useState<boolean>(false);
  const [customPassThreshold, setCustomPassThreshold] = useState<number>(40);
  const [customNegativeRate, setCustomNegativeRate] = useState<number>(0.20);

  // Categories & Exam Profiles
  const [categories, setCategories] = useState<QuizCategoryItem[]>([]);
  const [examProfiles, setExamProfiles] = useState<ExamProfile[]>([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedExamFilter, setSelectedExamFilter] = useState<string>('all');
  const [showQuizSettings, setShowQuizSettings] = useState(false);

  // Candidate Bilingual Toggle
  const [questionLangMode, setQuestionLangMode] = useState<'both' | 'np' | 'en'>('both');

  // AI Personalized Drill State
  const [aiDrillTopic, setAiDrillTopic] = useState<string>('Nepal Constitution & Governance');
  const [aiDrillExam, setAiDrillExam] = useState<string>('Section Officer (Sakha Adhikrit)');
  const [aiDrillDifficulty, setAiDrillDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [generatingDrill, setGeneratingDrill] = useState(false);

  // Deep AI Explanations per question
  const [aiExplanations, setAiExplanations] = useState<Record<string, { explanationEn: string; explanationNp: string; mnemonicTip: string }>>({});
  const [loadingAiExplain, setLoadingAiExplain] = useState<Record<string, boolean>>({});

  const questionCardRef = useRef<HTMLDivElement>(null);

  // Helper to shuffle arrays
  const shuffleArray = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Process questions with randomize options if enabled
  const prepareQuestions = (rawQuestions: QuizQuestion[], doRandomQ: boolean, doRandomOpts: boolean) => {
    let list = [...rawQuestions];
    if (doRandomQ) {
      list = shuffleArray(list);
    }
    if (doRandomOpts) {
      list = list.map(q => {
        if (q.questionType === 'true_false' || !q.options || q.options.length <= 1) return q;
        // Shuffle options and recalculate correct indices
        const originalOptionsWithIndices = q.options.map((opt, idx) => ({
          opt,
          optNp: q.optionsNp?.[idx],
          origIdx: idx
        }));
        const shuffled = shuffleArray(originalOptionsWithIndices);
        const newOptions = shuffled.map(s => s.opt);
        const newOptionsNp = shuffled.map(s => s.optNp || s.opt);
        
        let newCorrectOpt = 0;
        const newCorrectAnswers: number[] = [];
        shuffled.forEach((s, newIdx) => {
          if (s.origIdx === q.correctOption) {
            newCorrectOpt = newIdx;
          }
          if (q.correctAnswers?.includes(s.origIdx)) {
            newCorrectAnswers.push(newIdx);
          }
        });

        return {
          ...q,
          options: newOptions,
          optionsNp: newOptionsNp,
          correctOption: newCorrectOpt,
          correctAnswers: newCorrectAnswers.length > 0 ? newCorrectAnswers : [newCorrectOpt]
        };
      });
    }
    return list;
  };

  // Start a Standard Quiz Set
  // Signed-out visitors: remember what they picked, ask them to sign in, then start it.
  const pendingStartRef = useRef<QuizSet | null>(null);
  useEffect(() => {
    if (signedIn && pendingStartRef.current) {
      const qs = pendingStartRef.current;
      pendingStartRef.current = null;
      handleStartQuiz(qs);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const handleStartQuiz = async (qs: QuizSet) => {
    if (!signedIn) {
      pendingStartRef.current = qs;
      onOpenAuth?.();
      return;
    }
    try {
      const res = await fetch(`/api/quizzes/${qs.id}`);
      const gate = apiAuthOrLimitMessage(res);
      if (gate) {
        alert(gate);
        return;
      }

      const data = await res.json();
      if (data.quizSet && data.questions) {
        const prepared = prepareQuestions(data.questions, randomizeQuestions, randomizeOptions);
        setSelectedSet(data.quizSet);
        setQuestions(prepared);
        setCurrentQuestionIndex(0);
        setUserAnswers({});
        setFlaggedQuestions({});
        setTimeLeft(qs.timeLimitMinutes * 60);
        setQuizState('running');
        setAttemptResult(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });

        fetchLeaderboard(qs.id);
      }
    } catch (err) {
      console.error('Failed to load quiz:', err);
    }
  };

  // Generate Personalized AI Practice Drill
  const handleGenerateAiDrill = async (weakTopics?: string[]) => {
    setGeneratingDrill(true);
    try {
      const res = await fetch('/api/ai/personalized-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weakTopics: weakTopics || [aiDrillTopic],
          examProfile: aiDrillExam,
          count: 5
        })
      });

      const data = await res.json();
      if (data.quizSet && data.questions && data.questions.length > 0) {
        setSelectedSet(data.quizSet);
        setQuestions(data.questions);
        setCurrentQuestionIndex(0);
        setUserAnswers({});
        setFlaggedQuestions({});
        setTimeLeft(data.quizSet.timeLimitMinutes * 60);
        setQuizState('running');
        setAttemptResult(null);
      } else {
        alert('Failed to generate personalized AI drill. Please try again.');
      }
    } catch (err) {
      console.error('Failed AI Drill generation:', err);
      alert('Error connecting to AI diagnostic engine.');
    } finally {
      setGeneratingDrill(false);
    }
  };

  const fetchLeaderboard = async (setId: string) => {
    try {
      const res = await fetch(`/api/quizzes/${setId}/leaderboard`);
      const data = await res.json();
      setLeaderboard(data);
    } catch (err) {
      console.error('Failed to fetch leaderboard:', err);
    }
  };

  // Timer countdown hook
  useEffect(() => {
    if (quizState !== 'running') return;
    if (timeLeft <= 0) {
      handleSubmitQuiz();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [quizState, timeLeft]);

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (quizState !== 'running') return;

    const newAnswers = {
      ...userAnswers,
      [questionId]: optionIndex
    };

    setUserAnswers(newAnswers);
    // No auto-advance: the learner moves on with Next.
  };

  const handleToggleMultiSelect = (questionId: string, optionIndex: number) => {
    if (quizState !== 'running') return;

    const currentSelected = (userAnswers[questionId] as number[]) || [];
    let updated: number[];
    if (currentSelected.includes(optionIndex)) {
      updated = currentSelected.filter(i => i !== optionIndex);
    } else {
      updated = [...currentSelected, optionIndex].sort((a, b) => a - b);
    }

    setUserAnswers({
      ...userAnswers,
      [questionId]: updated
    });
  };

  const handleSelectTrueFalse = (questionId: string, value: boolean) => {
    if (quizState !== 'running') return;

    const newAnswers = {
      ...userAnswers,
      [questionId]: value
    };

    setUserAnswers(newAnswers);
    // No auto-advance: the learner moves on with Next.
  };

  const toggleFlagQuestion = (questionId: string) => {
    setFlaggedQuestions(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const navigateQuestion = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentQuestionIndex(index);
      if (questionCardRef.current) {
        questionCardRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    }
  };

  const handleSubmitQuiz = async () => {
    if (!selectedSet || quizState !== 'running') return;

    const timeTaken = selectedSet.timeLimitMinutes * 60 - timeLeft;

    try {
      const res = await fetch('/api/quizzes/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizSetId: selectedSet.id,
          answers: userAnswers,
          timeTakenSeconds: timeTaken,
          userName: userProfile?.name || 'Anonymous Candidate'
        })
      });

      const gate = apiAuthOrLimitMessage(res);
      if (gate) {
        alert(res.status === 401 ? 'Please sign in to submit your quiz and save your result.' : gate);
        return;
      }

      const data = await res.json();
      if (data.attempt) {
        setAttemptResult(data.attempt);
        setReviewFilter('all');
        setQuizState('completed');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (onAttemptComplete) {
          onAttemptComplete(data.attempt);
        }

        if (data.attempt.passed ?? data.attempt.percentage >= (selectedSet.passThreshold || customPassThreshold || 50)) {
          confetti({
            particleCount: 90,
            spread: 75,
            origin: { y: 0.6 }
          });
        }

        fetchLeaderboard(selectedSet.id);
      }
    } catch (err) {
      console.error('Failed to submit quiz:', err);
    }
  };

  const handleGenerateAiExplanation = async (q: QuizQuestion) => {
    try {
      setLoadingAiExplain((prev) => ({ ...prev, [q.id]: true }));
      const userChoiceIndex = userAnswers[q.id];
      const selectedText = typeof userChoiceIndex === 'number' && q.options
        ? q.options[userChoiceIndex]
        : Array.isArray(userChoiceIndex)
        ? userChoiceIndex.map(i => q.options?.[i]).filter(Boolean).join(', ')
        : userChoiceIndex !== undefined
        ? String(userChoiceIndex)
        : 'No Option Selected';
      const correctText = q.options ? q.options[q.correctOption] : 'N/A';

      const res = await fetch('/api/quizzes/ai-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: q.questionText,
          selectedOption: selectedText,
          correctOptionText: correctText,
          topic: q.topic || q.category
        })
      });

      const gate = apiAuthOrLimitMessage(res);
      if (gate) {
        alert(gate);
        return;
      }

      const data = await res.json();
      setAiExplanations((prev) => ({
        ...prev,
        [q.id]: data
      }));
    } catch (err) {
      console.error('Failed AI explanation generation:', err);
    } finally {
      setLoadingAiExplain((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Filtered Quiz Sets
  const SET_GROUPS: Record<string, [string, string]> = {
    other: ['Quizzes', 'क्विजहरू'],
    mock: ['Mock tests', 'नमुना परीक्षा'],
    subject: ['Subject-wise practice', 'विषयगत अभ्यास'],
    topic: ['Topic-wise practice', 'शीर्षकगत अभ्यास'],
  };
  const isBankSet = (qs: QuizSet) => String(qs.id).startsWith('qb-');
  const bankSets = quizSets.filter(isBankSet);
  const otherSets = quizSets.filter((qs) => !isBankSet(qs));
  const filteredSets = otherSets.filter(qs => {
    if (selectedCategoryFilter !== 'all' && qs.category !== selectedCategoryFilter) return false;
    if (selectedExamFilter !== 'all' && qs.examProfile !== selectedExamFilter) return false;
    return true;
  });

  const tr = L(lang);
  const sourceTag = (q: QuizQuestion) => {
    const src = (q as any).origin === 'past_paper' && q.source ? q.source : '';
    if (src) return <span className="bg-emerald-50 text-emerald-800 px-2.5 py-[3px] rounded-full truncate" title={src}>{tr(`Asked in ${src}`, `सोधिएको: ${src}`)}</span>;
    if ((q as any).origin === 'model') return <span className="bg-slate-100 text-slate-600 px-2.5 py-[3px] rounded-full">{tr('Model question', 'नमुना प्रश्न')}</span>;
    return null;
  };

  // Category chips: only categories that actually have mock papers.
  const groupedSets = (Object.keys(SET_GROUPS) as string[])
    .map((g) => [g, filteredSets.filter((qs) => ((qs as any).kind && SET_GROUPS[(qs as any).kind] ? (qs as any).kind : 'other') === g)] as const)
    .filter(([, list]) => list.length > 0);
  const setCategoryChips = Array.from(new Set(otherSets.map((qs) => qs.category).filter((c): c is string => !!c)));

  return (
    <div className="flex flex-col gap-6 pb-6">
      {/* Header (browse view only) */}
      {quizState === 'idle' && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-7">
          <div className="flex flex-col gap-2.5">
            <h1 className={H1}>
              {tr('Practice for', 'अभ्यास गर्नुहोस्')} <span className="marker">{tr('Lok Sewa', 'लोक सेवा')}</span>
            </h1>
            <p className="max-w-[38rem] text-[15px] leading-relaxed text-ink-soft">
              {tr('Timed, PSC-format mock papers with negative marking and explanations for every answer.', 'नेगेटिभ मार्किङसहित लोक सेवा ढाँचाका समयबद्ध नमुना परीक्षा र हरेक उत्तरको व्याख्या।')}
            </p>
          </div>
        </div>
      )}

      {/* IDLE STATE: BROWSE SETS OR GENERATE AI DRILL */}
      {quizState === 'idle' && (
        <>
          {subTab === 'leaderboard' ? (
            <Leaderboard
              quizSets={quizSets}
              lang={lang}
              currentUserName={userProfile?.name}
              onStartQuiz={(qs) => {
                setSubTab('quizzes');
                handleStartQuiz(qs);
              }}
            />
          ) : subTab === 'ai_drill' ? (
            /* AI PERSONALIZED DIAGNOSTIC DRILL BUILDER */
            <div className="bg-white rounded-2xl p-6 text-slate-900 space-y-6 shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>Personalized AI Diagnostic Drill</span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-mono text-[10px] font-bold">
                      Adaptive
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Generate an instant 5-question targeted mock drill on specific topics with Lok Sewa negative marking.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Focus Syllabus Topic:</label>
                  <select
                    value={aiDrillTopic}
                    onChange={(e) => setAiDrillTopic(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-full p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-300 font-medium"
                  >
                    <option value="Nepal Constitution & Governance">Nepal Constitution & Governance (संविधान र शासन)</option>
                    <option value="Nepal Geography & Environment">Nepal Geography & Climate (भूगोल र वातावरण)</option>
                    <option value="Public Administration & Civil Service">Public Administration & Civil Service Act (प्रशासन)</option>
                    <option value="Economics & Planning">Nepal Economy & 16th Plan (अर्थतन्त्र र योजना)</option>
                    <option value="Science, Tech & Computer">Science & Computer Literacy (विज्ञान र प्रविधि)</option>
                    <option value="Mathematics & Logical Reasoning">Logical Reasoning & Numerical IQ (तार्किक क्षमता)</option>
                    <option value="Current Affairs & Global Affairs">Current Affairs & International Affairs (समसामयिक)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Target Exam Post:</label>
                  <select
                    value={aiDrillExam}
                    onChange={(e) => setAiDrillExam(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-full p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-300 font-medium"
                  >
                    <option value="Section Officer (Sakha Adhikrit)">Section Officer (Sakha Adhikrit)</option>
                    <option value="Nayab Subba (NaSu)">Nayab Subba (NaSu)</option>
                    <option value="Kharidar">Kharidar (Level 4)</option>
                    <option value="Nepal Rastra Bank / Commercial Banks">Banking (NRB / NBL / RBB)</option>
                    <option value="Nepal Police / APF Inspector">Security Forces (Police Inspector)</option>
                    <option value="Teachers Service Commission (TSC)">Teachers Service Commission (TSC)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Difficulty:</label>
                  <select
                    value={aiDrillDifficulty}
                    onChange={(e) => setAiDrillDifficulty(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-full p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-300 font-medium"
                  >
                    <option value="medium">Medium (Lok Sewa Standard)</option>
                    <option value="easy">Easy (Foundational Review)</option>
                    <option value="hard">Hard (Multi-statement / Tricky)</option>
                  </select>
                </div>
              </div>

              <div className="bg-purple-50/60 rounded-xl p-3.5 text-xs text-purple-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Official Rule Applied:</strong> The generated drill enforces Lok Sewa 20% negative penalty (-0.20 marks per incorrect choice). All questions are vetted for single-correct answer validity.
                </div>
              </div>

              <button
                onClick={() => handleGenerateAiDrill()}
                disabled={generatingDrill}
                className="w-full py-3.5 font-bold text-xs rounded-full transition flex items-center justify-center gap-2 shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
              >
                {generatingDrill ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gemini AI is generating targeted practice drill...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate & Start 5-Question AI Diagnostic Drill</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* STANDARD MODEL SETS BROWSER */
            <QuizBankBrowser sets={bankSets} lang={lang} onStart={handleStartQuiz} attempts={signedIn ? attempts : []}>
            {(otherSets.length > 0 || bankSets.length === 0) && (
            <div className="space-y-5">
              {bankSets.length > 0 && <h2 className="text-[17px] font-semibold text-ink dark:text-white">{tr('Other quizzes', 'अन्य क्विज')}</h2>}
              {/* Category chips + compact settings toggle */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5" role="tablist" aria-label={tr('Categories', 'वर्गहरू')}>
                    {[{ value: 'all', label: tr('All', 'सबै') }, ...setCategoryChips.map((c) => ({ value: c, label: c }))].map((chip) => {
                      const active = selectedCategoryFilter === chip.value;
                      return (
                        <button
                          key={chip.value}
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCategoryFilter(chip.value)}
                          className={`h-8 px-3 rounded-full text-[13px] whitespace-nowrap border transition ${
                            active
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-300'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => setShowQuizSettings((v) => !v)}
                    aria-expanded={showQuizSettings}
                    aria-controls="quiz-settings-panel"
                    className={`shrink-0 h-8 px-3 rounded-full text-[13px] inline-flex items-center gap-1.5 border transition ${
                      showQuizSettings || selectedExamFilter !== 'all' || randomizeQuestions || randomizeOptions
                        ? 'border-sky-300 text-sky-700 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    {tr('Settings', 'सेटिङ')}
                  </button>
                </div>

                {showQuizSettings && (
                  <div id="quiz-settings-panel" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col gap-3 text-[13px] text-slate-700 dark:text-slate-300">
                    <label className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                      <span className="text-slate-500 dark:text-slate-400 sm:w-28 shrink-0">{tr('Exam', 'परीक्षा')}</span>
                      <select
                        value={selectedExamFilter}
                        onChange={(e) => setSelectedExamFilter(e.target.value)}
                        className="w-full sm:w-auto min-w-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-[13px] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-300"
                      >
                        <option value="all">{tr('All exams', 'सबै परीक्षा')}</option>
                        {examProfiles.map((e) => (
                          <option key={e.id} value={e.name}>{e.name}</option>
                        ))}
                      </select>
                    </label>
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={randomizeQuestions}
                          onChange={(e) => setRandomizeQuestions(e.target.checked)}
                          className="rounded text-sky-600 focus:ring-sky-300 w-4 h-4"
                        />
                        <span>{tr('Shuffle questions', 'प्रश्न मिलाउनुहोस्')}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={randomizeOptions}
                          onChange={(e) => setRandomizeOptions(e.target.checked)}
                          className="rounded text-sky-600 focus:ring-sky-300 w-4 h-4"
                        />
                        <span>{tr('Shuffle options', 'विकल्प मिलाउनुहोस्')}</span>
                      </label>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs text-slate-500">{tr('20% negative marking, as in Lok Sewa', 'लोक सेवा जस्तै २०% नेगेटिभ मार्किङ')}</span>
                      {(selectedCategoryFilter !== 'all' || selectedExamFilter !== 'all' || randomizeQuestions || randomizeOptions) && (
                        <button
                          onClick={() => {
                            setSelectedCategoryFilter('all');
                            setSelectedExamFilter('all');
                            setRandomizeQuestions(false);
                            setRandomizeOptions(false);
                          }}
                          className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline shrink-0"
                        >
                          {tr('Reset', 'रिसेट')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {quizSets.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-8 px-6 text-center flex flex-col items-center gap-1.5">
                  <Character pose="think" size={128} className="mb-1 ss-ch-pop" />
                  <p className="font-semibold text-ink dark:text-white">{tr('Practice papers coming soon', 'अभ्यास परीक्षा छिट्टै आउँदैछ')}</p>
                  <p className="max-w-md text-sm text-slate-500">
                    {tr('We are preparing full PSC-format papers. Check back soon.', 'लोक सेवा ढाँचाका पूर्ण परीक्षा तयार गर्दैछौं। छिट्टै फेरि हेर्नुहोस्।')}
                  </p>
                </div>
              )}

              {quizSets.length > 0 && filteredSets.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center text-sm text-slate-500">
                  {tr('No mock papers match these filters.', 'यी फिल्टरसँग मिल्ने नमुना परीक्षा छैन।')}{' '}
                  <button
                    onClick={() => {
                      setSelectedCategoryFilter('all');
                      setSelectedExamFilter('all');
                    }}
                    className="font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    {tr('Show all', 'सबै देखाउनुहोस्')}
                  </button>
                </div>
              )}

              {/* Quiz Sets Grid */}
              {groupedSets.map(([g, groupSets]) => (
              <section key={g} className="mb-7 last:mb-0">
                {groupedSets.length > 1 && (
                  <h2 className="flex items-baseline gap-2 mb-3 text-[17px] font-semibold text-ink dark:text-white">
                    {tr(SET_GROUPS[g][0], SET_GROUPS[g][1])}
                    <span className="text-[13px] font-medium text-slate-500">{groupSets.length}</span>
                  </h2>
                )}
              <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]">
                {groupSets.map((qs) => (
                  <article key={qs.id} className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col min-w-0 transition hover:border-sky-300 dark:hover:border-sky-700">
                    <div className="pt-4 px-[18px] pb-[30px] flex items-center justify-between gap-2" style={tintBand(qs.category || qs.id)}>
                      <span className="text-xs font-semibold text-ink bg-white/75 px-2.5 py-[5px] rounded-full truncate">{qs.category}</span>
                      <span className="text-xs font-semibold px-2.5 py-[5px] rounded-full bg-white/75 text-ink shrink-0">
                        {num(qs.timeLimitMinutes, lang)} {tr('min', 'मिनेट')}
                      </span>
                    </div>
                    <div className="px-[18px] pb-[18px] -mt-3.5 flex flex-col gap-2.5 flex-1">
                      <h3 className="font-display text-[18px] font-semibold leading-[1.25] text-ink">{lang === 'np' && qs.titleNp ? qs.titleNp : qs.title}</h3>
                      <p className="text-[13px] text-ink-soft leading-relaxed line-clamp-2">{lang === 'np' && qs.descriptionNp ? qs.descriptionNp : qs.description}</p>
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        <div className="bg-sky-50 rounded-[14px] p-2.5">
                          <div className="text-[11px] text-[#667085]">{tr('Questions', 'प्रश्न')}</div>
                          <div className="font-semibold text-[15px] mt-0.5 text-ink">{num(qs.totalQuestions, lang)}</div>
                        </div>
                        <div className="bg-sky-50 rounded-[14px] p-2.5">
                          <div className="text-[11px] text-[#667085]">{tr('Level', 'तह')}</div>
                          <div className="font-semibold text-[15px] mt-0.5 text-ink truncate">{qs.level}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleStartQuiz(qs)}
                        className="mt-auto h-11 rounded-full bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 transition"
                      >
                        {tr('Start mock', 'परीक्षा सुरु गर्नुहोस्')} →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              </section>
              ))}
            </div>
            )}
            </QuizBankBrowser>
          )}
        </>
      )}

      {/* RUNNING STATE: TIMED EXAM — calm, big question, big options, ring timer, dot palette */}
      {quizState === 'running' && selectedSet && questions.length > 0 && (() => {
        const q = questions[currentQuestionIndex];
        const selectedOpt = userAnswers[q.id];
        const isFlagged = !!flaggedQuestions[q.id];
        const totalSecs = selectedSet.timeLimitMinutes * 60;
        const tone = timerTone(timeLeft, totalSecs);
        const showEn = questionLangMode !== 'np' || !q.questionTextNp;
        const showNp = questionLangMode !== 'en' && !!q.questionTextNp && q.questionTextNp !== q.questionText;
        const negPct = Math.round((selectedSet.negativeMarkRate ?? customNegativeRate ?? 0.2) * 100);
        const isAnswered = (id: string) => userAnswers[id] !== undefined && !(Array.isArray(userAnswers[id]) && (userAnswers[id] as number[]).length === 0);
        const answeredCount = questions.filter((qq) => isAnswered(qq.id)).length;
        const leaveExam = () => {
          setQuizState('idle');
          setSelectedSet(null);
        };

        return (
          <div className="flex flex-col gap-5 pt-4">
            {/* Sticky bar: title, ring timer, time bar and Submit */}
            <div className="sticky top-[72px] sm:top-[84px] z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur rounded-[24px] shadow-soft px-4 py-3 sm:px-5 flex flex-col gap-2.5">
              <div className="flex items-center gap-3 sm:gap-4">
                <TimerRing left={timeLeft} total={totalSecs} lang={lang} size={60} label={tr('Time remaining', 'बाँकी समय')} />
                <div className="min-w-0 flex-1">
                  <div className={`text-[12.5px] text-slate-500 dark:text-slate-400 truncate ${tone.urgent ? '' : 'max-sm:hidden'}`}>
                    {tone.urgent ? <span className="font-semibold text-rose-600 dark:text-rose-400">{tr('Hurry, time is almost up!', 'छिटो गर्नुहोस्, समय सकिँदैछ!')}</span> : <>{tr('Time remaining', 'बाँकी समय')} · {selectedSet.category}</>}
                  </div>
                  <h1 className="font-display text-[15px] sm:text-[22px] font-semibold leading-tight text-ink dark:text-white line-clamp-2 sm:line-clamp-1">
                    {lang === 'np' && selectedSet.titleNp ? selectedSet.titleNp : selectedSet.title}
                  </h1>
                </div>
                <button onClick={handleSubmitQuiz} className="shrink-0 h-11 px-4 sm:px-5 rounded-full bg-ink text-white dark:bg-white dark:text-ink text-[14px] font-semibold hover:bg-black transition">
                  <span className="sm:hidden">{tr('Submit', 'बुझाउनुहोस्')}</span>
                  <span className="max-sm:hidden">{tr('Submit exam', 'परीक्षा बुझाउनुहोस्')}</span>
                </button>
              </div>
              <div className="qz-timer-bar" aria-hidden="true">
                <i style={{ width: `${totalSecs ? Math.max(0, (timeLeft / totalSecs) * 100) : 0}%`, background: tone.color }} />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 items-start">
              <div ref={questionCardRef} className="flex-[1_1_520px] min-w-0 rc-paper p-5 sm:p-7 flex flex-col gap-5 scroll-mt-44">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span className="inline-flex items-baseline gap-1.5 font-display text-ink dark:text-white">
                    <span className="rc-hand text-[15px] text-[#c2410c] dark:text-[#fdba74]">{tr('Question', 'प्रश्न')}</span>
                    <span className="text-[26px] font-bold leading-none">{num(currentQuestionIndex + 1, lang)}</span>
                    <span className="text-[15px] text-slate-400">/ {num(questions.length, lang)}</span>
                  </span>
                  {q.questionTextNp && (
                    <div className="inline-flex rounded-full border-2 border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900" role="group" aria-label={tr('Question language', 'प्रश्नको भाषा')}>
                      {([['en', 'EN'], ['both', 'EN + नेपाली'], ['np', 'नेपाली']] as const).map(([m, lbl]) => (
                        <button key={m} onClick={() => setQuestionLangMode(m)} aria-pressed={questionLangMode === m}
                          className={`h-8 px-3 rounded-full text-[12.5px] font-semibold transition ${questionLangMode === m ? 'bg-ink text-white dark:bg-white dark:text-ink' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 text-[12px] font-medium -mt-2">
                  <span className="bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200 px-2.5 py-[3px] rounded-full truncate max-w-full">{q.topic || q.subject || q.category}</span>
                  {sourceTag(q)}
                </div>

                <div className="flex flex-col gap-2">
                  {showEn && (
                    <h2 className="font-display text-[21px] sm:text-[25px] font-semibold leading-[1.35] tracking-[-0.01em] text-ink dark:text-white [text-wrap:pretty]">{q.questionText}</h2>
                  )}
                  {showNp && <p className={`${showEn ? 'text-[18px] text-slate-600 dark:text-slate-300' : 'font-display text-[23px] sm:text-[25px] font-semibold text-ink dark:text-white'} leading-[1.45]`}>{q.questionTextNp}</p>}
                  {q.questionType === 'multiple_select' && (
                    <p className="text-[13px] font-semibold text-sky-800 dark:text-sky-300">{tr('Select all that apply.', 'लागू हुने सबै छान्नुहोस्।')}</p>
                  )}
                </div>

                <div className="flex flex-col gap-3" role={q.questionType === 'multiple_select' ? 'group' : 'radiogroup'}>
                  {q.questionType === 'true_false'
                    ? [true, false].map((val, k) => {
                        const on = selectedOpt === val;
                        return (
                          <button key={String(val)} role="radio" aria-checked={on} onClick={() => handleSelectTrueFalse(q.id, val)} className={`qz-opt ${on ? 'on' : ''}`}>
                            <span className="qz-key">{on ? <Check className="w-4 h-4" strokeWidth={3.5} /> : k === 0 ? 'A' : 'B'}</span>
                            {val ? tr('True', 'सत्य') : tr('False', 'गलत')}
                          </button>
                        );
                      })
                    : q.options.map((opt, k) => {
                        const multi = q.questionType === 'multiple_select';
                        const on = multi ? ((selectedOpt as number[]) || []).includes(k) : selectedOpt === k;
                        const optNp = q.optionsNp?.[k];
                        return (
                          <button
                            key={k}
                            role={multi ? 'checkbox' : 'radio'}
                            aria-checked={on}
                            onClick={() => (multi ? handleToggleMultiSelect(q.id, k) : handleSelectOption(q.id, k))}
                            className={`qz-opt ${on ? 'on' : ''}`}
                          >
                            <span className="qz-key">{on ? <Check className="w-4 h-4" strokeWidth={3.5} /> : String.fromCharCode(65 + k)}</span>
                            <span className="min-w-0">
                              {questionLangMode === 'np' && optNp ? optNp : opt}
                              {questionLangMode === 'both' && optNp && optNp !== opt && <span className="block text-[14.5px] text-slate-500 dark:text-slate-400 mt-0.5">{optNp}</span>}
                            </span>
                          </button>
                        );
                      })}
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 pt-1">
                  <button
                    onClick={() => navigateQuestion(Math.max(0, currentQuestionIndex - 1))}
                    disabled={currentQuestionIndex === 0}
                    className="justify-self-start h-12 px-4 sm:px-5 rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[15px] font-semibold text-ink dark:text-white disabled:opacity-35 hover:border-ink transition inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> <span className="max-[400px]:sr-only">{tr('Previous', 'अघिल्लो')}</span>
                  </button>
                  <button
                    onClick={() => toggleFlagQuestion(q.id)}
                    aria-pressed={isFlagged}
                    className={`h-12 px-4 rounded-full text-[14px] font-semibold transition inline-flex items-center gap-1.5 border-2 ${isFlagged ? 'bg-amber-200 border-amber-500 text-amber-900' : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'}`}
                  >
                    <Flag className="w-4 h-4" fill={isFlagged ? 'currentColor' : 'none'} /> {isFlagged ? tr('Flagged', 'चिन्हित') : tr('Flag', 'चिन्ह')}
                  </button>
                  {currentQuestionIndex < questions.length - 1 ? (
                    <button
                      onClick={() => navigateQuestion(currentQuestionIndex + 1)}
                      className="justify-self-end h-12 px-5 sm:px-6 rounded-full bg-ink text-white dark:bg-white dark:text-ink text-[15px] font-semibold shadow-pill hover:bg-black transition inline-flex items-center gap-1"
                    >
                      {tr('Next', 'अर्को')} <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={handleSubmitQuiz} className="justify-self-end h-12 px-5 sm:px-6 rounded-full bg-emerald-600 text-white text-[15px] font-semibold hover:bg-emerald-700 transition inline-flex items-center gap-1">
                      <Check className="w-4 h-4" strokeWidth={3} /> {tr('Submit', 'बुझाउनुहोस्')}
                    </button>
                  )}
                </div>
              </div>

              <aside className="flex-[1_1_260px] bg-white dark:bg-slate-900 rounded-[24px] p-5 shadow-soft flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-[16px] text-ink dark:text-white">{tr('All questions', 'सबै प्रश्न')}</h3>
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                    {tr(`${answeredCount} of ${questions.length} answered`, `${num(questions.length, lang)} मध्ये ${num(answeredCount, lang)} उत्तर`)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden -mt-1">
                  <div className="h-full rounded-full bg-ink dark:bg-slate-200 transition-[width] duration-300" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {questions.map((qq, k) => {
                    const a = isAnswered(qq.id);
                    const f = !!flaggedQuestions[qq.id];
                    const c = k === currentQuestionIndex;
                    return (
                      <button
                        key={qq.id}
                        onClick={() => navigateQuestion(k)}
                        aria-current={c ? 'step' : undefined}
                        aria-label={tr(`Question ${k + 1}`, `प्रश्न ${num(k + 1, lang)}`)}
                        className={`qz-dot ${f ? 'flag' : a ? 'ans' : ''} ${c ? 'cur' : ''}`}
                      >
                        {num(k + 1, lang)}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12.5px] text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full bg-ink dark:bg-slate-200" />{tr('Answered', 'उत्तर दिइएको')}</span>
                  <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full bg-[#fef3c7] border-2 border-[#f59e0b]" />{tr('Flagged', 'चिन्हित')}</span>
                  <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full border-2 border-dashed border-slate-300" />{tr('Not answered', 'उत्तर नदिइएको')}</span>
                </div>
                <p className={`text-[13px] leading-normal rounded-2xl px-3 py-2.5 ${negPct > 0 ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>
                  {negPct > 0
                    ? tr(`Negative marking: −${negPct}% per wrong answer, as in the real paper.`, `गलत उत्तरमा ${num(negPct, lang)}% अंक कट्टा हुन्छ।`)
                    : tr('No negative marking in this exam.', 'यस परीक्षामा ऋणात्मक अंक छैन।')}
                </p>
                <button onClick={leaveExam} className="self-start text-[13px] text-slate-500 dark:text-slate-400 underline underline-offset-2 hover:text-ink dark:hover:text-white">
                  {tr('Leave exam', 'परीक्षा छोड्नुहोस्')}
                </button>
              </aside>
            </div>
          </div>
        );
      })()}

      {/* COMPLETED STATE: RESULT — a simple report card */}
      {quizState === 'completed' && attemptResult && (() => {
        const total = attemptResult.totalQuestions || questions.length;
        const correct = attemptResult.correctCount;
        const wrong = attemptResult.incorrectCount;
        const skipped = attemptResult.skippedCount ?? total - correct - wrong;
        const subjectList: { subject: string; accuracy: number; correct?: number; total?: number }[] = Array.isArray(attemptResult.subjectBreakdown)
          ? (attemptResult.subjectBreakdown as any[])
          : attemptResult.subjectBreakdown
            ? Object.entries(attemptResult.subjectBreakdown).map(([subject, d]: [string, any]) => ({ subject, accuracy: d.accuracy || 0, correct: d.correct, total: d.total }))
            : [];
        const isRight = (qq: QuizQuestion) => {
          const userOpt = attemptResult.answers[qq.id];
          if (qq.questionType === 'true_false') {
            const expected = qq.isTrue !== undefined ? qq.isTrue : qq.correctOption === 0 || String(qq.correct_answer || '').toLowerCase() === 'true';
            return { ok: userOpt === expected, skipped: userOpt === undefined || userOpt === null, correctText: expected ? tr('True', 'सत्य') : tr('False', 'गलत'), yourText: userOpt === undefined ? '' : userOpt ? tr('True', 'सत्य') : tr('False', 'गलत') };
          }
          if (qq.questionType === 'multiple_select') {
            const exp = qq.correctAnswers || [qq.correctOption];
            const mine = Array.isArray(userOpt) ? (userOpt as number[]) : [];
            return {
              ok: exp.length === mine.length && exp.every((i) => mine.includes(i)),
              skipped: mine.length === 0,
              correctText: exp.map((i) => qq.options[i]).join(', '),
              yourText: mine.map((i) => qq.options[i]).join(', ')
            };
          }
          return {
            ok: userOpt === qq.correctOption,
            skipped: userOpt === undefined || userOpt === null,
            correctText: qq.options[qq.correctOption],
            yourText: typeof userOpt === 'number' ? qq.options[userOpt] : ''
          };
        };
        const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;
        const weakest = [...subjectList].filter((s) => s.accuracy < 70).sort((a, b) => a.accuracy - b.accuracy)[0]?.subject
          || attemptResult.recommendations?.weakAreas?.[0];
        const coach = coachLine(lang, correct, total, weakest);
        const results = questions.map((qq) => isRight(qq));
        const shown = questions
          .map((qq, k) => ({ qq, k, r: results[k] }))
          .filter(({ r }) => reviewFilter === 'all' || (reviewFilter === 'right' ? r.ok : reviewFilter === 'wrong' ? !r.ok && !r.skipped : r.skipped));
        const backToList = () => {
          setQuizState('idle');
          setSelectedSet(null);
        };

        return (
          <div className="flex flex-col gap-5 pt-4">
            {/* 1. Report card: coach + score ring */}
            <section className="rc-paper p-5 sm:p-7 flex flex-col md:flex-row md:items-center gap-6">
              <span className="rc-tape" style={{ ['--tape' as any]: attemptResult.passed ? '#c9f3e1' : '#ffd6a8' }} />
              <div className="flex-1 min-w-0 flex flex-col gap-4">
                <div className="text-[12.5px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {lang === 'np' && selectedSet?.titleNp ? selectedSet.titleNp : selectedSet?.title}
                </div>
                <div className="qz-coach"><Coach
                  pose={coach.pose}
                  text={coach.text}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => selectedSet && handleStartQuiz(selectedSet)} className="h-11 px-5 rounded-full bg-ink hover:bg-black text-white dark:bg-white dark:text-ink text-[15px] font-semibold transition inline-flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4" /> {tr('Try again', 'फेरि दिनुहोस्')}
                      </button>
                      <button onClick={backToList} className="h-11 px-5 rounded-full border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-ink dark:text-white text-[15px] font-semibold hover:border-ink transition">
                        {tr('Back to tests', 'सबै परीक्षा')}
                      </button>
                    </div>
                  }
                /></div>
                <div className="inline-flex self-start items-center gap-1.5 text-[13.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> {tr('Saved to your Dashboard → Preparation', 'तपाईंको ड्यासबोर्ड → तयारीमा सुरक्षित')}
                </div>
              </div>
              <div className="shrink-0 self-center flex flex-col items-center gap-2">
                <div className="relative">
                  <SketchRing value={attemptResult.percentage} size={176} label={tr('Your score', 'तपाईंको अंक')}>
                    <div>
                      <div className="text-[12.5px] text-slate-500 dark:text-slate-400">{tr('Your score', 'तपाईंको अंक')}</div>
                      <div className="rc-big text-[38px]">{num(+attemptResult.score.toFixed(1), lang)}</div>
                      <div className="text-[14px] text-slate-500 dark:text-slate-400">{tr(`out of ${total}`, `${num(total, lang)} मध्ये`)}</div>
                    </div>
                  </SketchRing>
                  <span className="absolute -top-2 -right-4 bg-white dark:bg-slate-900 rounded-full"><ScoreStamp pct={attemptResult.percentage} lang={lang} /></span>
                </div>
                <span className={`text-[14px] font-bold px-3.5 py-1 rounded-full ${attemptResult.passed ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'}`}>
                  {attemptResult.passed ? tr('Passed', 'उत्तीर्ण') : tr('Not passed yet', 'अनुत्तीर्ण')}
                </span>
              </div>
            </section>

            {/* 2. Three small tiles: right answers, time, negative marks */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rc-tile mint rc-pop">
                <Target className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />
                <span className="rc-big text-[28px] sm:text-[34px] mt-1">{num(accuracy, lang)}%</span>
                <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{tr('Accuracy', 'शुद्धता')}</span>
              </div>
              <div className="rc-tile blue rc-pop" style={{ animationDelay: '60ms' }}>
                <Clock className="w-6 h-6 text-sky-700 dark:text-sky-300" />
                <span className="rc-big text-[28px] sm:text-[34px] mt-1">{num(formatTime(attemptResult.timeTakenSeconds), lang)}</span>
                <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{tr('Time taken', 'लागेको समय')}</span>
              </div>
              <div className="rc-tile lav rc-pop" style={{ animationDelay: '120ms' }}>
                <Minus className="w-6 h-6 text-rose-600 dark:text-rose-300" strokeWidth={3} />
                <span className="rc-big text-[28px] sm:text-[34px] mt-1">−{num(attemptResult.negativeMarksDeducted || 0, lang)}</span>
                <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{tr('Negative marks', 'ऋणात्मक अंक')}</span>
              </div>
            </div>

            {/* 3. Right / wrong / left */}
            <section className="bg-white dark:bg-slate-900 rounded-[24px] shadow-soft p-5 sm:p-6 flex flex-col gap-4">
              <h2 className="font-display text-lg font-semibold text-ink dark:text-white">{tr('Your answers', 'तपाईंका उत्तर')}</h2>
              <AnswerStrip correct={correct} wrong={wrong} skipped={skipped} lang={lang} />
            </section>

            {/* 4. Subjects in traffic-light colours */}
            <section className="bg-white dark:bg-slate-900 rounded-[24px] shadow-soft p-5 sm:p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink dark:text-white">{tr('Accuracy by subject', 'विषयगत शुद्धता')}</h2>
                <span className="flex gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-emerald-500" />{tr('Good', 'राम्रो')}</span>
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-amber-500" />{tr('Okay', 'ठीकै')}</span>
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-rose-500" />{tr('Practise more', 'थप अभ्यास')}</span>
                </span>
              </div>
              {subjectList.length === 0 && <p className="text-sm text-slate-500">{tr('No subject breakdown for this mock.', 'विषयगत विवरण उपलब्ध छैन।')}</p>}
              {subjectList.map((s) => {
                const p = Math.round(s.accuracy);
                const t = toneOf(p);
                const bar = t === 'good' ? 'bg-emerald-500' : t === 'ok' ? 'bg-amber-500' : 'bg-rose-500';
                return (
                  <div key={s.subject} className="flex items-center gap-3 py-1">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${bar}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap justify-between gap-x-3 text-[14.5px]">
                        <span className="font-semibold text-ink dark:text-white min-w-0 line-clamp-2">{s.subject}</span>
                        <span className="text-slate-500 shrink-0 text-[13.5px]">
                          {s.total ? tr(`${s.correct ?? 0} right of ${s.total} · `, `${num(s.total, lang)} मध्ये ${num(s.correct ?? 0, lang)} सही · `) : ''}<span className="font-semibold text-ink dark:text-white">{num(p, lang)}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${bar} transition-[width] duration-500`} style={{ width: `${Math.max(4, p)}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
              {attemptResult.recommendations?.weakAreas && attemptResult.recommendations.weakAreas.length > 0 && (
                <div className="mt-1 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">{tr('Work on:', 'सुधार गर्नुहोस्:')}</span>
                  {attemptResult.recommendations.weakAreas.map((w) => (
                    <span key={w} className="text-xs font-medium px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{w}</span>
                  ))}
                </div>
              )}
            </section>

            {/* 5. Every question with ✓ / ✗ */}
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink dark:text-white">{tr('Check each question', 'हरेक प्रश्न हेर्नुहोस्')}</h2>
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={tr('Show', 'देखाउनुहोस्')}>
                  {([
                    ['all', tr('All', 'सबै'), questions.length, 'bg-ink text-white dark:bg-white dark:text-ink'],
                    ['wrong', tr('Wrong', 'गलत'), results.filter((r) => !r.ok && !r.skipped).length, 'bg-rose-600 text-white'],
                    ['right', tr('Right', 'सही'), results.filter((r) => r.ok).length, 'bg-emerald-600 text-white'],
                    ['left', tr('Left', 'छोडेको'), results.filter((r) => r.skipped).length, 'bg-slate-500 text-white'],
                  ] as const).map(([key, label, n, on]) => (
                    <button key={key} role="tab" aria-selected={reviewFilter === key} onClick={() => setReviewFilter(key)}
                      className={`h-9 px-3.5 rounded-full text-[13px] font-semibold transition ${reviewFilter === key ? on : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                      {label} · {num(n, lang)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-[24px] px-4 sm:px-6 py-1 shadow-soft">
                {shown.length === 0 && <p className="rc-hand text-[17px] text-slate-500 py-6 text-center">{tr('Nothing here.', 'यहाँ केही छैन।')}</p>}
                {shown.map(({ qq, k, r }, i) => {
                  const aiExplain = aiExplanations[qq.id];
                  const loadingExplain = loadingAiExplain[qq.id];
                  return (
                    <div key={qq.id} className={`flex gap-3.5 py-4 ${i < shown.length - 1 ? 'border-b border-dashed border-slate-200 dark:border-slate-700' : ''}`}>
                      <span
                        className="qz-mark"
                        style={{ background: r.ok ? '#12a150' : r.skipped ? '#98a2b3' : '#e0453a' }}
                        aria-label={r.ok ? tr('Correct', 'सही') : r.skipped ? tr('Skipped', 'छोडिएको') : tr('Wrong', 'गलत')}
                      >
                        {r.ok ? <Check className="w-5 h-5" strokeWidth={3.5} /> : r.skipped ? <Minus className="w-5 h-5" strokeWidth={3.5} /> : <X className="w-5 h-5" strokeWidth={3.5} />}
                      </span>
                      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                        <div className="font-semibold text-[15.5px] text-ink dark:text-white leading-snug">
                          <span className="text-slate-400 mr-1">{num(k + 1, lang)}.</span>
                          {lang === 'np' && qq.questionTextNp ? qq.questionTextNp : qq.questionText}
                        </div>
                        {sourceTag(qq) && <div className="flex text-[11.5px] font-medium">{sourceTag(qq)}</div>}
                        <div className="flex flex-col gap-1 text-[14px]">
                          {!r.ok && !r.skipped && (
                            <span className="inline-flex items-start gap-1.5 text-rose-700 dark:text-rose-300">
                              <X className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={3} />
                              <span><span className="font-semibold">{tr('You chose:', 'तपाईंको:')}</span> <span className="line-through decoration-rose-300">{r.yourText}</span></span>
                            </span>
                          )}
                          {r.skipped && <span className="text-slate-500">{tr('You left this one.', 'यो छोड्नुभयो।')}</span>}
                          <span className="inline-flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                            <Check className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={3} />
                            <span><span className="font-semibold">{tr('Correct:', 'सही उत्तर:')}</span> {r.correctText}</span>
                          </span>
                        </div>
                        {(qq.explanation || aiExplain) && (
                          <div className="text-[13.5px] text-slate-700 dark:text-slate-300 bg-sky-50 dark:bg-sky-950/30 rounded-2xl px-3 py-2.5 leading-relaxed">
                            {aiExplain ? (lang === 'np' ? aiExplain.explanationNp : aiExplain.explanationEn) : qq.explanation}
                            {aiExplain?.mnemonicTip && <span className="block mt-1 text-ink dark:text-white">💡 {aiExplain.mnemonicTip}</span>}
                          </div>
                        )}
                        {!aiExplain && !r.ok && (
                          <button
                            onClick={() => handleGenerateAiExplanation(qq)}
                            disabled={loadingExplain}
                            className="self-start mt-0.5 h-9 px-3.5 rounded-full text-[13px] font-semibold bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200 hover:brightness-95 disabled:opacity-60 inline-flex items-center gap-1.5"
                          >
                            {loadingExplain ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            {loadingExplain ? tr('Explaining…', 'व्याख्या गर्दै…') : tr('Explain with AI', 'एआईबाट व्याख्या')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        );
      })()}
    </div>
  );
};
