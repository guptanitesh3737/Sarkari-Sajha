import React, { useState, useMemo, useEffect } from 'react';
import { Character } from './characters/Character';
import { SketchRing, AnswerStrip, WeekDots, Coach, ScoreStamp, coachLine, toneOf } from './dashboard/ReportCard';
import {
  User,
  Bookmark,
  Clock,
  Sparkles,
  Award,
  Settings,
  ChevronRight,
  Calendar,
  Building2,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Flame,
  Target,
  TrendingUp,
  Brain,
  Trash2,
  Search,
  Filter,
  ArrowRight,
  ShieldCheck,
  Crown,
  FileText,
  AlertTriangle,
  RotateCcw,
  BookOpen,
  Check,
  X,
  Minus,
  ChevronDown,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  Vacancy,
  UserProfile,
  QuizSet,
  QuizAttempt,
  NotificationLog,
  ApplicationTrack,
  ApplicationStatus,
  Language,
  DashboardSubTab,
  UserSubscription,
  TopicAccuracyStat,
  UserPreparationSummary
} from '../types';
import { t } from '../utils/translations';
import {
  getClosingSoonVacancies,
  getRecommendedVacanciesForUser,
  getRecommendedQuizzes
} from '../utils/userDashboardUtils';
import { calculateUserPreparationSummary } from '../utils/prepSummary';
import { progressBySet, accuracyOf, formatDuration, scoreTone } from '../utils/attempts';
import { num, L, daysLeft } from '../utils/ui';
import { INITIAL_USER_PROFILE, INITIAL_APPLICATIONS, INITIAL_QUIZ_ATTEMPTS } from '../data/seedData';

// IDs of the demo/seed records. These must never be shown as a real user's stats.
const SEED_ATTEMPT_IDS = new Set(INITIAL_QUIZ_ATTEMPTS.map((a) => a.id));
const SEED_APPLICATION_IDS = new Set(INITIAL_APPLICATIONS.map((a) => a.id));

interface DashboardProps {
  userProfile: UserProfile;
  firebaseUser: FirebaseUser | null;
  vacancies: Vacancy[];
  quizSets: QuizSet[];
  quizAttempts?: QuizAttempt[];
  applications: ApplicationTrack[];
  notifications: NotificationLog[];
  subscription?: UserSubscription;
  lang: Language;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenSubscription?: () => void;
  onSelectVacancy: (vacancy: Vacancy) => void;
  onToggleBookmark?: (vacancy: Vacancy) => void;
  onToggleSaveVacancy?: (vacancyId: string) => void;
  onOpenSheetsSync?: () => void;
  onUpdateApplicationStatus?: (appId: string, status: ApplicationStatus, notes?: string, feePaid?: boolean) => void;
  onRemoveApplication?: (appId: string) => void;
  onStartQuiz?: (quizSetId: string) => void;
  onNavigateTab?: (tab: string) => void;
  onSendTestNotification?: (channel: 'sms' | 'email' | 'push') => void;
  onUpdateProfile?: (updatedProfile: UserProfile) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  userProfile,
  firebaseUser,
  vacancies,
  quizSets,
  quizAttempts: rawQuizAttempts = [],
  applications: rawApplications,
  notifications,
  subscription,
  lang,
  onOpenAuth,
  onOpenProfile,
  onOpenSubscription,
  onSelectVacancy,
  onToggleBookmark,
  onToggleSaveVacancy,
  onUpdateApplicationStatus,
  onRemoveApplication,
  onStartQuiz,
  onNavigateTab,
  onSendTestNotification,
  onUpdateProfile
}) => {
  // Guests (signed out) never see the demo profile, attempts or applications.
  // Signed-in users only see their own records (seed records are filtered out defensively).
  const isGuest = !firebaseUser;
  const quizAttempts = useMemo(
    () => (isGuest ? [] : rawQuizAttempts.filter((a) => !SEED_ATTEMPT_IDS.has(a.id))),
    [isGuest, rawQuizAttempts]
  );
  const applications = useMemo(
    () => (isGuest ? [] : rawApplications.filter((a) => !SEED_APPLICATION_IDS.has(a.id))),
    [isGuest, rawApplications]
  );
  const isSeedProfile = userProfile.id === INITIAL_USER_PROFILE.id;
  const realName = isGuest || isSeedProfile ? '' : (userProfile.name || firebaseUser?.displayName || '').trim();

  const [activeSubTab, setActiveSubTab] = useState<DashboardSubTab>('overview');
  const [savedSearchQuery, setSavedSearchQuery] = useState('');
  const [savedStatusFilter, setSavedStatusFilter] = useState<string>('All');
  const [historyLimit, setHistoryLimit] = useState(15);
  const [openAttempt, setOpenAttempt] = useState<string | null>(null);

  // A guest only ever sees the overview (e.g. after signing out on another sub-tab).
  useEffect(() => {
    if (isGuest) setActiveSubTab('overview');
  }, [isGuest]);

  // Compute Saved Vacancies from applications
  const savedVacanciesMap = useMemo(() => {
    const map = new Map<string, ApplicationTrack>();
    applications.forEach(app => {
      map.set(app.vacancyId, app);
    });
    return map;
  }, [applications]);

  const savedVacanciesList = useMemo(() => {
    return vacancies
      .filter(v => savedVacanciesMap.has(v.id))
      .map(v => ({
        vacancy: v,
        appTrack: savedVacanciesMap.get(v.id)!
      }));
  }, [vacancies, savedVacanciesMap]);

  const filteredSavedVacancies = useMemo(() => {
    return savedVacanciesList.filter(item => {
      if (savedStatusFilter !== 'All' && item.appTrack.status !== savedStatusFilter) {
        return false;
      }
      if (savedSearchQuery.trim()) {
        const q = savedSearchQuery.toLowerCase().trim();
        const matchTitle = item.vacancy.title.toLowerCase().includes(q);
        const matchOrg = (item.vacancy.organization || item.vacancy.org || '').toLowerCase().includes(q);
        const matchNotes = (item.appTrack.notes || '').toLowerCase().includes(q);
        return matchTitle || matchOrg || matchNotes;
      }
      return true;
    });
  }, [savedVacanciesList, savedStatusFilter, savedSearchQuery]);

  // Compute Closing Soon Vacancies
  const closingSoonList = useMemo(() => {
    return getClosingSoonVacancies(vacancies, 30);
  }, [vacancies]);

  // Compute Recommended Vacancies
  const recommendedList = useMemo(() => {
    if (isGuest || isSeedProfile) return [];
    return getRecommendedVacanciesForUser(vacancies, userProfile);
  }, [vacancies, userProfile, isGuest, isSeedProfile]);

  // Compute Preparation Summary (Streak, Accuracy, Weak Subjects)
  const prepSummary: UserPreparationSummary = useMemo(() => {
    return calculateUserPreparationSummary(quizAttempts);
  }, [quizAttempts]);

  // Compute Recommended Quizzes based on weak topics
  const recommendedQuizzesList = useMemo(() => {
    return getRecommendedQuizzes(quizSets, prepSummary.weakTopics, userProfile);
  }, [quizSets, prepSummary.weakTopics, userProfile]);

  // Question-bank progress: sets attempted per exam, with accuracy and best score.
  const setProgress = useMemo(() => progressBySet(quizAttempts), [quizAttempts]);
  const examProgress = useMemo(() => {
    const byExam = new Map<string, { id: string; name: string; nameNp: string; total: number; done: number; attempts: QuizAttempt[] }>();
    for (const s of quizSets as (QuizSet & { examProfile?: string; categoryNp?: string })[]) {
      if (!String(s.id).startsWith('qb-') || !s.examProfile) continue;
      const e = byExam.get(s.examProfile) || { id: s.examProfile, name: s.category || s.examProfile, nameNp: s.categoryNp || '', total: 0, done: 0, attempts: [] };
      e.total += 1;
      if (setProgress.has(s.id)) e.done += 1;
      byExam.set(s.examProfile, e);
    }
    for (const a of quizAttempts) {
      const e = a.examProfile ? byExam.get(a.examProfile) : undefined;
      if (e) e.attempts.push(a);
    }
    return [...byExam.values()].filter((e) => e.attempts.length > 0).sort((a, b) => b.attempts.length - a.attempts.length);
  }, [quizSets, quizAttempts, setProgress]);
  /** Attempt number of each attempt within its set (1 = first try). */
  const attemptNo = useMemo(() => {
    const m = new Map<string, number>();
    const seen = new Map<string, number>();
    [...quizAttempts].sort((a, b) => String(a.attemptedAt).localeCompare(String(b.attemptedAt))).forEach((a) => {
      const n = (seen.get(a.quizSetId) || 0) + 1;
      seen.set(a.quizSetId, n);
      m.set(a.id, n);
    });
    return m;
  }, [quizAttempts]);
  // Simple totals for the visual report card.
  const totals = useMemo(() => quizAttempts.reduce((t, a) => {
    const c = a.correctCount ?? 0, w = a.incorrectCount ?? 0;
    t.correct += c; t.wrong += w;
    t.skipped += a.unattemptedCount ?? a.skippedCount ?? Math.max(0, (a.totalQuestions || 0) - c - w);
    return t;
  }, { correct: 0, wrong: 0, skipped: 0 }), [quizAttempts]);
  const bestScore = quizAttempts.reduce((m, a) => Math.max(m, a.percentage ?? 0), 0);
  const subjectRows = useMemo(() => {
    const seen = new Set<string>();
    const all = [...prepSummary.weakTopics, ...prepSummary.strongTopics]
      .filter((t) => t.totalAnswered > 0 && !seen.has(t.topic) && seen.add(t.topic))
      .sort((a, b) => a.accuracy - b.accuracy || b.totalAnswered - a.totalAnswered);
    // Keep it short: the 3 that need most work and the 3 best.
    return all.length <= 6 ? all : [...all.slice(0, 3), ...all.slice(-3)];
  }, [prepSummary]);
  const KIND_LABEL: Record<string, [string, string]> = {
    mock: ['Mock test', 'नमुना परीक्षा'], pyq: ['Past paper', 'विगतको प्रश्नपत्र'], subject: ['Subject practice', 'विषयगत अभ्यास'], topic: ['Topic practice', 'शीर्षकगत अभ्यास'],
  };

  const isPro = subscription?.tier === 'pro' || subscription?.tier === 'yearly_pro';

  const np = lang === 'np';

  // App passes onToggleSaveVacancy; older callers pass onToggleBookmark. Support both.
  const toggleSave = (v: Vacancy) => {
    if (onToggleBookmark) onToggleBookmark(v);
    else onToggleSaveVacancy?.(v.id);
  };

  const card = 'rounded-[2rem] bg-white dark:bg-slate-900 shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10';
  const cardHead = 'flex items-center justify-between gap-3';
  const cardTitle = 'font-display text-xl font-semibold text-ink dark:text-white';
  const linkBtn = 'inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink dark:text-slate-400 dark:hover:text-white transition';
  const blackPill =
    'inline-flex items-center justify-center gap-2 rounded-full bg-ink dark:bg-white text-white dark:text-ink font-medium hover:bg-black transition';
  const ghostPill =
    'inline-flex items-center justify-center gap-2 rounded-full ring-1 ring-slate-200 dark:ring-white/15 text-ink dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition';
  const row = 'flex items-center justify-between gap-4 py-4 border-b border-slate-100 dark:border-white/10 last:border-0';
  const empty = 'py-10 text-center text-sm text-ink-soft dark:text-slate-400';

  const subTabs = [
    { id: 'overview' as DashboardSubTab, labelEn: 'Overview', labelNp: 'सारांश' },
    { id: 'saved' as DashboardSubTab, labelEn: 'Saved', labelNp: 'सुरक्षित', count: savedVacanciesList.length },
    { id: 'closing_soon' as DashboardSubTab, labelEn: 'Closing soon', labelNp: 'अन्तिम म्याद', count: closingSoonList.filter((c) => c.isUrgent).length },
    { id: 'recommended' as DashboardSubTab, labelEn: 'For you', labelNp: 'तपाईंका लागि', count: recommendedList.length },
    { id: 'preparation' as DashboardSubTab, labelEn: 'Preparation', labelNp: 'तयारी', count: quizAttempts.length }
  ];

  const tr = L(lang);
  const firstName = realName.split(' ')[0] || '';
  const greeting = firstName ? tr(`Namaste, ${firstName}`, `नमस्ते, ${firstName}`) : tr('Namaste', 'नमस्ते');
  const hasPrepData = quizAttempts.length > 0;
  const coach = coachLine(lang, totals.correct, totals.correct + totals.wrong, subjectRows.find((t) => t.accuracy < 70)?.topic);

  const upcoming = (savedVacanciesList.length
    ? savedVacanciesList
        .map(({ vacancy }) => ({ vacancy, sub: vacancy.shortOrg || vacancy.organization }))
    : closingSoonList.map(({ vacancy }) => ({ vacancy, sub: vacancy.shortOrg || vacancy.organization }))
  )
    .map((x) => ({ ...x, dl: daysLeft(x.vacancy.application_deadline || x.vacancy.deadline) }))
    .filter((x) => x.dl >= 0 && Number.isFinite(x.dl))
    .sort((a, b) => a.dl - b.dl)
    .slice(0, 4);

  const panel = 'bg-white dark:bg-slate-900 rounded-[24px] shadow-soft';

  return (
    <div className="flex flex-col gap-4 sm:gap-5 pt-5 sm:pt-7 pb-6 min-w-0">
      {/* HEADER */}
      <section className="ss-hero p-5 sm:p-7 pr-32 sm:pr-56 min-h-[168px] flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
        <img src="/illustrations/reader.svg" alt="" decoding="async" className="ss-hero-art ss-float" />
        <div className="flex flex-col gap-1 min-w-0">
          <p className="text-[15px] font-medium text-slate-900 dark:text-white">{greeting}! 👋</p>
          <h1 className="font-display font-semibold tracking-tight leading-tight text-slate-900 dark:text-white text-2xl sm:text-[28px] [text-wrap:balance]">
            {isGuest
              ? tr('Prepare smarter for government exams', 'सरकारी परीक्षाको तयारी अझ सजिलो')
              : tr('What would you like to study today?', 'आज के पढ्ने?')}
          </h1>
        </div>
        {!isGuest && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isPro && onOpenSubscription && (
              <button onClick={onOpenSubscription} className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
                <Crown className="w-4 h-4 text-amber-500" />
                {tr('Go Pro', 'प्रो लिनुहोस्')}
              </button>
            )}
            <button onClick={onOpenProfile} className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
              <Settings className="w-4 h-4" />
              {tr('Profile', 'प्रोफाइल')}
            </button>
            {onNavigateTab && (
              <button onClick={() => onNavigateTab('quizzes')} className="h-10 px-5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition">
                {tr('Take a mock', 'नमुना परीक्षा दिनुहोस्')}
              </button>
            )}
          </div>
        )}
      </section>

      {/* GUEST PITCH */}
      {isGuest && (
        <section className={`${panel} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between`}>
          <div className="min-w-0 flex items-center gap-4">
            <Character pose="wave" size={84} className="hidden sm:block shrink-0 -my-3" />
            <div className="min-w-0">
            <p className="text-[15px] font-semibold text-slate-900 dark:text-white">
              {tr('Track your mocks, streak and saved vacancies in one place', 'नमुना परीक्षा, अभ्यास र सुरक्षित विज्ञापन एकै ठाउँमा')}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {tr(
                'Sign in to save vacancies, see your accuracy and get deadline reminders. Mocks are free.',
                'विज्ञापन सुरक्षित गर्न, आफ्नो शुद्धता हेर्न र म्याद सम्झना पाउन लगइन गर्नुहोस्। नमुना परीक्षा निःशुल्क छ।'
              )}
            </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button onClick={onOpenAuth} className="h-10 px-5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition">
              {tr('Sign in', 'लगइन')}
            </button>
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('quizzes')}
                className="h-10 px-5 rounded-full border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                {tr('Take a free mock', 'निःशुल्क नमुना परीक्षा')}
              </button>
            )}
          </div>
        </section>
      )}

      {/* SUB-NAV (signed-in only; guests have no personal data to browse) */}
      {!isGuest && (
        <nav className="flex items-center gap-1 p-1 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto no-scrollbar max-w-full w-fit">
          {subTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`h-8 px-3 rounded-full text-[13px] whitespace-nowrap inline-flex items-center gap-1.5 transition ${active ? 'bg-sky-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
              >
                {np ? tab.labelNp : tab.labelEn}
                {tab.count ? <span className="text-xs opacity-70">{num(tab.count, lang)}</span> : null}
              </button>
            );
          })}
        </nav>
      )}

      {/* OVERVIEW */}
      {(isGuest || activeSubTab === 'overview') && (
        <div className="flex flex-col gap-4 sm:gap-5">
          {!isGuest && (
            <section className="rc-paper p-5 sm:p-6 mt-2 flex flex-col lg:flex-row lg:items-center gap-5">
              <span className="rc-tape" style={{ ['--tape' as any]: '#ffd6a8' }} />
              <div className="flex-1 min-w-0">
                <Coach
                  pose={coach.pose}
                  text={coach.text}
                  action={hasPrepData ? (
                    <button onClick={() => setActiveSubTab('preparation')} className="self-start inline-flex items-center gap-1 text-[14px] font-semibold text-sky-700 dark:text-sky-400 hover:underline">
                      {tr('See my progress', 'मेरो प्रगति हेर्नुहोस्')} <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : onNavigateTab && (
                    <button onClick={() => onNavigateTab('quizzes')} className="self-start h-11 px-6 rounded-full bg-ink hover:bg-black text-white dark:bg-white dark:text-ink text-[15px] font-semibold transition">
                      {tr('Take a test', 'परीक्षा दिनुहोस्')}
                    </button>
                  )}
                />
              </div>
              <div className="lg:w-[300px] shrink-0 rounded-3xl bg-[#fff1e6] dark:bg-[#3a2620] p-4">
                <div className="flex items-center gap-2 mb-3 text-[14px] font-semibold text-slate-800 dark:text-slate-100">
                  <Flame className="w-5 h-5 text-[#ea580c]" fill="currentColor" />
                  {tr('This week', 'यो हप्ता')}
                  <span className="ml-auto rc-hand text-[#c2410c] dark:text-[#fdba74] text-[15px]">
                    {tr(`${prepSummary.streakDays} day streak`, `${num(prepSummary.streakDays, lang)} दिन लगातार`)}
                  </span>
                </div>
                <WeekDots attempts={quizAttempts} lang={lang} />
              </div>
            </section>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { cls: 'blue', tab: 'preparation' as DashboardSubTab, label: tr('Right answers', 'सही उत्तर'),
                big: isGuest || !hasPrepData ? '—' : `${num(prepSummary.overallAccuracy, lang)}%`,
                art: <SketchRing value={isGuest || !hasPrepData ? 0 : prepSummary.overallAccuracy} size={64}><Target className="w-6 h-6 text-slate-500" /></SketchRing> },
              { cls: 'lav', tab: 'preparation' as DashboardSubTab, label: tr('Tests taken', 'दिएका परीक्षा'),
                big: isGuest ? '—' : num(quizAttempts.length, lang), art: <FileText className="w-10 h-10 text-rose-500" strokeWidth={1.6} /> },
              { cls: 'peach', tab: 'closing_soon' as DashboardSubTab, label: tr('Closing this week', 'यो हप्ता सकिने'),
                big: num(closingSoonList.filter((c) => c.daysRemaining <= 7).length, lang), art: <Clock className="w-10 h-10 text-[#ea580c]" strokeWidth={1.6} /> },
              { cls: 'mint', tab: 'saved' as DashboardSubTab, label: tr('Saved jobs', 'सुरक्षित पद'),
                big: isGuest ? '—' : num(savedVacanciesList.length, lang), art: <Bookmark className="w-10 h-10 text-emerald-600" strokeWidth={1.6} /> },
            ].map((k, i) => (
              <button key={k.label} onClick={() => (isGuest ? onOpenAuth() : setActiveSubTab(k.tab))}
                className={`rc-tile ${k.cls} rc-pop`} style={{ animationDelay: `${i * 60}ms` }}>
                <div className="h-16 grid place-items-center">{k.art}</div>
                <span className="rc-big text-[34px]">{k.big}</span>
                <span className="text-[13.5px] font-semibold text-slate-700 dark:text-slate-200">{k.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 items-stretch">
            <section className={`${panel} flex-[1_1_300px] min-w-0 p-4 sm:p-5 flex flex-col gap-1`}>
              <div className="flex justify-between items-baseline mb-1">
                <h2 className="font-semibold text-slate-900 dark:text-white">{tr('Closing soon', 'चाँडै सकिने')}</h2>
              </div>
              {upcoming.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">{tr('No open deadlines right now.', 'अहिले कुनै खुला अन्तिम मिति छैन।')}</p>
              ) : (
                upcoming.map(({ vacancy, sub, dl }) => (
                  <button key={vacancy.id} onClick={() => onSelectVacancy(vacancy)} className="flex gap-3 items-center py-2.5 border-t border-slate-100 dark:border-slate-800 text-left min-w-0">
                    <span className={`w-11 flex-none text-center font-display font-semibold text-lg ${dl <= 10 ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {num(dl, lang)}{tr('d', 'दि')}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold leading-[1.3] text-slate-900 dark:text-white line-clamp-1">{np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}</span>
                      <span className="block text-xs text-slate-500 truncate">{sub}</span>
                    </span>
                  </button>
                ))
              )}
            </section>
          </div>

          {!isGuest && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tr('Recommended for you', 'तपाईंका लागि सिफारिस')}</h2>
              {recommendedList.length === 0 ? (
                <p className="text-sm text-slate-500">{tr('Update your profile to get recommendations.', 'सिफारिसका लागि प्रोफाइल अपडेट गर्नुहोस्।')}</p>
              ) : (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))]">
                  {recommendedList.slice(0, 3).map(({ vacancy, matchScore: ms }) => (
                    <button
                      key={vacancy.id}
                      onClick={() => onSelectVacancy(vacancy)}
                      className={`${panel} text-left p-4 flex flex-col gap-2 min-w-0 hover:border-sky-300 dark:hover:border-sky-700 transition`}
                    >
                      <span className="self-start text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        {tr(`${ms}% match`, `${num(ms, lang)}% मिलान`)}
                      </span>
                      <span className="font-semibold text-[15px] leading-[1.3] text-slate-900 dark:text-white">{np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}</span>
                      <span className="text-[12.5px] text-slate-500 dark:text-slate-400">{vacancy.shortOrg || vacancy.organization}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUB-TAB 2: SAVED VACANCIES (SAVE/UNSAVE SYSTEM) */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'saved' && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 space-y-6 shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <Bookmark className="w-5 h-5 fill-indigo-600 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                  {lang === 'np' ? 'सुरक्षित विज्ञापनहरू' : 'Saved Vacancies'}
                </h2>
                <span className="bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold px-2 py-0.5 rounded-full">
                  {savedVacanciesList.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'np'
                  ? 'तपाईंका सुरक्षित विज्ञापनहरू सुरक्षित रूपमा फायरस्टोरमा भण्डार गरिएका छन्।'
                  : 'Your saved jobs are strictly isolated to your authenticated account.'}
              </p>
            </div>

            {/* Filter & Search */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={lang === 'np' ? 'सुरक्षितमा खोज्नुहोस्...' : 'Search saved...'}
                  value={savedSearchQuery}
                  onChange={(e) => setSavedSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-full text-xs bg-sky-50/70 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-sky-300 w-44 sm:w-56"
                />
              </div>

              <select
                value={savedStatusFilter}
                onChange={(e) => setSavedStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-full text-xs bg-sky-50/70 dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
              >
                <option value="All">{lang === 'np' ? 'सबै स्थिति' : 'All Status'}</option>
                <option value="Bookmarked">Bookmarked</option>
                <option value="Applied">Applied</option>
                <option value="Admit Card Issued">Admit Card Issued</option>
                <option value="Exam Attended">Exam Attended</option>
                <option value="Interview">Interview</option>
                <option value="Selected">Selected</option>
              </select>
            </div>
          </div>

          {filteredSavedVacancies.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 mx-auto flex items-center justify-center">
                <Bookmark className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {savedSearchQuery || savedStatusFilter !== 'All'
                  ? (lang === 'np' ? 'कुनै नतिजा फेला परेन।' : 'No saved vacancies match your filter criteria.')
                  : (lang === 'np' ? 'कुनै विज्ञापन सुरक्षित गरिएको छैन।' : 'You have not saved any vacancies yet.')}
              </p>
              {onNavigateTab && (
                <button
                  onClick={() => onNavigateTab('vacancies')}
                  className="px-4 py-2 bg-slate-900 dark:bg-blue-600 text-white rounded-full text-xs font-bold hover:bg-slate-800 transition"
                >
                  {lang === 'np' ? 'विज्ञापनहरू खोज्नुहोस्' : 'Explore Open Vacancies'}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSavedVacancies.map(({ vacancy, appTrack }) => (
                <div
                  key={vacancy.id}
                  className="p-5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60 space-y-4 hover:shadow-xs transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          {appTrack.status}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          {vacancy.category}
                        </span>
                      </div>

                      <h3
                        onClick={() => onSelectVacancy(vacancy)}
                        className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 cursor-pointer line-clamp-2"
                      >
                        {vacancy.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {vacancy.organization || vacancy.org}
                      </p>
                    </div>

                    <button
                      onClick={() => toggleSave(vacancy)}
                      className="p-2 rounded-full text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition shrink-0"
                      title={lang === 'np' ? 'हटाउनुहोस् (Unsave)' : 'Unsave Vacancy'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Meta parameters */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-white dark:bg-slate-900/80 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">
                        {lang === 'np' ? 'अन्तिम म्याद' : 'Deadline'}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {vacancy.application_deadline || vacancy.deadline || 'Ongoing'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">
                        {lang === 'np' ? 'दस्तुर (Fee)' : 'Application Fee'}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        NPR {vacancy.application_fee ?? vacancy.fee ?? 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">
                        {lang === 'np' ? 'प्रदेश' : 'Province'}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {vacancy.province}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">
                        {lang === 'np' ? 'सुरक्षित मिति' : 'Saved Date'}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {appTrack.appliedAt || 'Recently'}
                      </span>
                    </div>
                  </div>

                  {/* Card Action Buttons */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-700">
                    <button
                      onClick={() => onSelectVacancy(vacancy)}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1"
                    >
                      <span>{lang === 'np' ? 'पूर्ण विवरण' : 'Full Notice'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    {(vacancy.applyUrl || vacancy.official_source_url) && (
                      <a
                        href={vacancy.applyUrl || vacancy.official_source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full text-xs font-bold transition shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
                      >
                        <span>{lang === 'np' ? 'फाराम भर्नुहोस्' : 'Apply Online'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUB-TAB 3: CLOSING SOON */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'closing_soon' && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 space-y-6 shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-rose-600" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                {lang === 'np' ? 'अन्तिम म्याद बाँकी रहेका विज्ञापनहरू' : 'Upcoming Application Deadlines (Closing Soon)'}
              </h2>
              <span className="bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-bold px-2 py-0.5 rounded-full">
                {closingSoonList.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'np'
                ? 'म्याद समाप्त हुन लागेका सरकारी तथा बैंकिङ विज्ञापनहरूको प्रत्यक्ष काउन्टडाउन।'
                : 'Live countdown timers for vacancies approaching single-fee and double-fee closing dates.'}
            </p>
          </div>

          {closingSoonList.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              {lang === 'np' ? 'अहिले कुनै तत्काल म्याद सकिन लागेको विज्ञापन छैन।' : 'No upcoming deadlines right now.'}
            </div>
          ) : (
            <div className="space-y-3">
              {closingSoonList.map(({ vacancy, daysRemaining, hoursRemaining, isUrgent, isClosingToday, statusLabelEn, statusLabelNp }) => (
                <div
                  key={vacancy.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isUrgent
                      ? 'bg-rose-50/60 dark:bg-rose-950/20'
                      : 'bg-slate-50 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-black flex items-center space-x-1 ${
                          isUrgent
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500 text-slate-950'
                        }`}
                      >
                        <Clock className="w-3 h-3 mr-1" />
                        <span>{lang === 'np' ? statusLabelNp : statusLabelEn}</span>
                      </span>

                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {vacancy.category} • {vacancy.province}
                      </span>
                    </div>

                    <h3
                      onClick={() => onSelectVacancy(vacancy)}
                      className="text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:text-blue-600 cursor-pointer"
                    >
                      {vacancy.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>{vacancy.organization || vacancy.org}</span>
                      <span>•</span>
                      <span>Single Fee Deadline: <strong className="text-slate-800 dark:text-slate-200">{vacancy.application_deadline || vacancy.deadline}</strong></span>
                      {vacancy.doubleFeeDeadline && (
                        <>
                          <span>•</span>
                          <span>Double Fee: <strong className="text-amber-700 dark:text-amber-400">{vacancy.doubleFeeDeadline}</strong></span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2.5 shrink-0">
                    <button
                      onClick={() => toggleSave(vacancy)}
                      className={`p-2.5 rounded-full border text-xs font-bold transition ${
                        savedVacanciesMap.has(vacancy.id)
                          ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                      title="Save / Bookmark"
                    >
                      <Bookmark className={`w-4 h-4 ${savedVacanciesMap.has(vacancy.id) ? 'fill-indigo-600 text-indigo-600' : ''}`} />
                    </button>

                    <button
                      onClick={() => onSelectVacancy(vacancy)}
                      className="px-4 py-2 rounded-full bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:bg-slate-800 transition"
                    >
                      {lang === 'np' ? 'हेर्नुहोस्' : 'View Notice'}
                    </button>

                    {(vacancy.applyUrl || vacancy.official_source_url) && (
                      <a
                        href={vacancy.applyUrl || vacancy.official_source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-bold transition shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
                      >
                        <span>{lang === 'np' ? 'फाराम भर्नुहोस्' : 'Apply'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUB-TAB 4: RECOMMENDED FOR YOU */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'recommended' && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 space-y-6 shadow-soft ring-1 ring-black/[0.03] dark:ring-white/10">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
                {lang === 'np' ? 'तपाईंका लागि उपयुक्त सिफारिसहरू' : 'Recommended for you'}
              </h2>
              <span className="bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-xs font-bold px-2 py-0.5 rounded-full">
                {recommendedList.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'np'
                ? `तपाईंको योग्यता (${userProfile.qualificationLevel}), विषय (${userProfile.fieldOfStudy}), प्रदेश (${userProfile.province}) र उमेर अनुसार मिल्ने पदहरू।`
                : `Matched specifically with your qualification (${userProfile.qualificationLevel}), study field (${userProfile.fieldOfStudy}), and province.`}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendedList.map(({ vacancy, matchScore, matchReasonsEn, matchReasonsNp, isTopMatch }) => (
              <div
                key={vacancy.id}
                className="p-5 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60 space-y-4 hover:border-blue-400/80 transition flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                        isTopMatch
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                          : 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                      }`}
                    >
                      {matchScore}% Match Score
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      {vacancy.category}
                    </span>
                  </div>

                  <h3
                    onClick={() => onSelectVacancy(vacancy)}
                    className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 cursor-pointer line-clamp-2"
                  >
                    {vacancy.title}
                  </h3>

                  <p className="text-xs text-slate-500">
                    {vacancy.organization || vacancy.org} • {vacancy.province}
                  </p>

                  {/* Match Rationale Highlights */}
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 block">
                      {lang === 'np' ? 'किन यो पद सिफारिस गरियो:' : 'Why this matches:'}
                    </span>
                    {(lang === 'np' ? matchReasonsNp : matchReasonsEn).map((reason, idx) => (
                      <div key={idx} className="flex items-center space-x-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span>{reason}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/80 dark:border-slate-700">
                  <span className="text-xs text-slate-500">
                    Deadline: <strong className="text-slate-800 dark:text-slate-200">{vacancy.application_deadline || vacancy.deadline}</strong>
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => toggleSave(vacancy)}
                      className={`p-2 rounded-full border text-xs font-bold transition ${
                        savedVacanciesMap.has(vacancy.id)
                          ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                      title="Save / Bookmark"
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${savedVacanciesMap.has(vacancy.id) ? 'fill-indigo-600 text-indigo-600' : ''}`} />
                    </button>
                    <button
                      onClick={() => onSelectVacancy(vacancy)}
                      className="px-3 py-1.5 rounded-full bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:bg-slate-800 transition"
                    >
                      {lang === 'np' ? 'विवरण' : 'Details'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUB-TAB 5: YOUR PREPARATION (QUIZ ATTEMPTS, STREAK, WEAK SUBJECTS) */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'preparation' && (
        <div className="flex flex-col gap-5">
          {/* 1. Coach + big accuracy ring */}
          <section className="rc-paper p-5 sm:p-7 mt-2 flex flex-col md:flex-row md:items-center gap-6">
            <span className="rc-tape" style={{ ['--tape' as any]: '#bfe0f7' }} />
            <div className="flex-1 min-w-0">
              <Coach
                pose={coach.pose}
                text={coach.text}
                action={onNavigateTab && (
                  <button onClick={() => onNavigateTab('quizzes')} className="self-start h-11 px-6 rounded-full bg-ink hover:bg-black text-white dark:bg-white dark:text-ink text-[15px] font-semibold transition">
                    {hasPrepData ? tr('Take another test', 'अर्को परीक्षा दिनुहोस्') : tr('Take a test', 'परीक्षा दिनुहोस्')}
                  </button>
                )}
              />
            </div>
            <div className="flex flex-col items-center gap-1 shrink-0 self-center">
              <SketchRing value={hasPrepData ? prepSummary.overallAccuracy : 0} size={168} label={tr('Accuracy', 'शुद्धता')}>
                <div>
                  <div className="rc-big text-[44px]">{hasPrepData ? `${num(prepSummary.overallAccuracy, lang)}%` : '—'}</div>
                  <div className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">{tr('right answers', 'सही उत्तर')}</div>
                </div>
              </SketchRing>
            </div>
          </section>

          {/* 2. Three picture tiles */}
          <div className="grid grid-cols-2 md:grid-cols-[1fr_1fr_1.6fr] gap-3">
            <div className="rc-tile blue rc-pop">
              <FileText className="w-7 h-7 text-sky-700 dark:text-sky-300" />
              <span className="rc-big text-[40px] mt-1">{num(quizAttempts.length, lang)}</span>
              <span className="text-[14px] font-semibold text-slate-700 dark:text-slate-200">{tr('Tests taken', 'दिएका परीक्षा')}</span>
            </div>
            <div className="rc-tile mint rc-pop" style={{ animationDelay: '60ms' }}>
              <Award className="w-7 h-7 text-emerald-700 dark:text-emerald-300" />
              <span className="rc-big text-[40px] mt-1">{hasPrepData ? `${num(bestScore, lang)}%` : '—'}</span>
              <span className="text-[14px] font-semibold text-slate-700 dark:text-slate-200">{tr('Best marks', 'सबैभन्दा धेरै अंक')}</span>
            </div>
            <div className="rc-tile peach rc-pop col-span-2 md:col-span-1 !items-stretch" style={{ animationDelay: '120ms' }}>
              <div className="flex items-center justify-center gap-2">
                <Flame className="w-6 h-6 text-[#ea580c]" fill="currentColor" />
                <span className="rc-big text-[30px]">{num(prepSummary.streakDays, lang)}</span>
                <span className="text-[14px] font-semibold text-slate-700 dark:text-slate-200">{tr(prepSummary.streakDays === 1 ? 'day in a row' : 'days in a row', 'दिन लगातार')}</span>
              </div>
              <div className="mt-3"><WeekDots attempts={quizAttempts} lang={lang} /></div>
            </div>
          </div>

          {/* 3. All answers at a glance */}
          {hasPrepData && (
            <section className={`${panel} p-5 sm:p-6 flex flex-col gap-4`}>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tr('All your answers', 'तपाईंका सबै उत्तर')}</h2>
              <AnswerStrip correct={totals.correct} wrong={totals.wrong} skipped={totals.skipped} lang={lang} />
            </section>
          )}

          {/* 4. Subjects: traffic lights */}
          {subjectRows.length > 0 && (
            <section className={`${panel} p-5 sm:p-6 flex flex-col gap-3`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tr('Your subjects', 'तपाईंका विषय')}</h2>
                <span className="flex gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-emerald-500" />{tr('Good', 'राम्रो')}</span>
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-amber-500" />{tr('Okay', 'ठीकै')}</span>
                  <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-rose-500" />{tr('Practise more', 'थप अभ्यास')}</span>
                </span>
              </div>
              {subjectRows.map((s) => {
                const t = toneOf(s.accuracy);
                const bar = t === 'good' ? 'bg-emerald-500' : t === 'ok' ? 'bg-amber-500' : 'bg-rose-500';
                return (
                  <div key={s.topic} className="flex items-center gap-3 py-1.5">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${bar}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-3 text-[14.5px]">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">{s.topic}</span>
                        <span className="text-slate-500 shrink-0">{tr(`${s.correct} of ${s.totalAnswered}`, `${num(s.totalAnswered, lang)} मा ${num(s.correct, lang)}`)}</span>
                      </div>
                      <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(4, s.accuracy)}%` }} />
                      </div>
                    </div>
                    {t !== 'good' && onNavigateTab && (
                      <button onClick={() => onNavigateTab('quizzes')} className="shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 hover:brightness-95">
                        {tr('Practise', 'अभ्यास')}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {/* 5. Exams: how much is done */}
          {examProgress.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tr('Your exams', 'तपाईंका परीक्षा')}</h2>
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]">
                {examProgress.map((e) => {
                  const pct = Math.round((e.done / e.total) * 100);
                  const best = Math.max(...e.attempts.map((a) => a.percentage ?? 0));
                  return (
                    <button key={e.id} onClick={() => { onNavigateTab?.('quizzes'); window.history.pushState({ tab: 'quizzes' }, '', `/quiz/${e.id}`); window.dispatchEvent(new Event('ss:navigate')); }}
                      className={`${panel} text-left p-4 flex items-center gap-4 hover:-translate-y-0.5 transition`}>
                      <SketchRing value={pct} size={86} color="#12a150" label={tr('Sets done', 'सम्पन्न सेट')}>
                        <img src={`/illustrations/exams/${e.id}.svg`} alt="" loading="lazy" decoding="async" width={44} height={44} className="w-11 h-11" onError={(ev) => ((ev.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
                      </SketchRing>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[16px] text-slate-900 dark:text-white leading-snug">{np && e.nameNp ? e.nameNp : e.name}</div>
                        <div className="mt-1 text-[14px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          {tr(`${e.done} of ${e.total} sets done`, `${num(e.total, lang)} मध्ये ${num(e.done, lang)} सेट सकियो`)}
                        </div>
                        <div className="mt-1 text-[13px] text-slate-500">
                          {tr(`Best marks ${best}% · ${e.attempts.length} ${e.attempts.length === 1 ? 'test' : 'tests'}`, `उत्कृष्ट अंक ${num(best, lang)}% · ${num(e.attempts.length, lang)} परीक्षा`)}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 6. Test history: simple cards, full detail on tap */}
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{tr('Your tests', 'तपाईंका परीक्षा')}</h2>
              <span className="text-sm text-slate-500">{num(quizAttempts.length, lang)}</span>
            </div>
            {quizAttempts.length === 0 ? (
              <div className={`${panel} py-10 px-6 text-center`}>
                <Character pose="sleep" size={110} className="mx-auto mb-2" />
                <p className="rc-hand text-lg text-slate-600 dark:text-slate-300">{tr('Nothing here yet. Your tests will show up here.', 'अहिले केही छैन। तपाईंका परीक्षा यहाँ देखिनेछन्।')}</p>
              </div>
            ) : (
              <>
                {quizAttempts.slice(0, historyLimit).map((a) => {
                  const correct = a.correctCount ?? 0, wrong = a.incorrectCount ?? 0;
                  const skipped = a.unattemptedCount ?? a.skippedCount ?? Math.max(0, (a.totalQuestions || 0) - correct - wrong);
                  const d = new Date(a.attemptedAt);
                  const when = Number.isNaN(d.getTime()) ? '' : d.toLocaleString(np ? 'ne-NP' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
                  const kind = KIND_LABEL[a.kind || ''];
                  const n = attemptNo.get(a.id) || 1;
                  const title = (np && a.quizTitleNp ? a.quizTitleNp : a.quizTitle) || tr('Practice set', 'अभ्यास सेट');
                  const total = a.totalQuestions || correct + wrong + skipped;
                  const open = openAttempt === a.id;
                  return (
                    <article key={a.id} className={`${panel} p-4 sm:p-5 flex flex-col gap-3`}>
                      <div className="flex items-center gap-4">
                        <ScoreStamp pct={a.percentage ?? 0} lang={lang} />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[15.5px] text-slate-900 dark:text-white leading-snug line-clamp-2">{title}</div>
                          <div className="mt-1 text-[12.5px] text-slate-500 flex flex-wrap gap-x-2">
                            <span>{when}</span>
                            {kind && <span>· {tr(kind[0], kind[1])}</span>}
                            {n > 1 && <span>· {tr(`try ${n}`, `${num(n, lang)}औं पटक`)}</span>}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[13px] font-semibold">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><Check className="w-3.5 h-3.5" strokeWidth={3} />{num(correct, lang)}</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><X className="w-3.5 h-3.5" strokeWidth={3} />{num(wrong, lang)}</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Minus className="w-3.5 h-3.5" strokeWidth={3} />{num(skipped, lang)}</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300"><Clock className="w-3.5 h-3.5" />{formatDuration(a.timeTakenSeconds)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button onClick={() => setOpenAttempt(open ? null : a.id)} aria-expanded={open} className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900">
                          {open ? tr('Hide details', 'विवरण लुकाउनुहोस्') : tr('See details', 'विवरण हेर्नुहोस्')}
                          <ChevronDown className={`w-4 h-4 transition ${open ? 'rotate-180' : ''}`} />
                        </button>
                        {onStartQuiz && (
                          <button onClick={() => onStartQuiz(a.quizSetId)} className="h-9 px-4 rounded-full bg-ink hover:bg-black text-white dark:bg-white dark:text-ink text-[13px] font-semibold inline-flex items-center gap-1.5 transition">
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Try again', 'फेरि दिनुहोस्')}
                          </button>
                        )}
                      </div>
                      {open && (
                        <div className="rc-pop flex flex-col gap-3 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700">
                          <AnswerStrip correct={correct} wrong={wrong} skipped={skipped} lang={lang} compact />
                          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[13px]">
                            {[
                              [tr('Exam', 'परीक्षा'), a.category || a.examName || '—'],
                              [tr('Subject', 'विषय'), a.subjectName || a.topic || '—'],
                              [tr('Marks', 'अंक'), `${num(a.score, lang)} / ${num(total, lang)}`],
                              [tr('Accuracy', 'शुद्धता'), `${num(accuracyOf(a), lang)}%`],
                              [tr('Minus marks', 'कट्टा अंक'), (a.negativeMarksDeducted ?? 0) > 0 ? `−${num(a.negativeMarksDeducted ?? 0, lang)}` : tr('None', 'छैन')],
                              [tr('Result', 'नतिजा'), a.passed ? tr('Passed', 'उत्तीर्ण') : tr('Not passed', 'अनुत्तीर्ण')],
                              [tr('Time', 'समय'), formatDuration(a.timeTakenSeconds)],
                              [tr('Try', 'पटक'), num(n, lang)],
                            ].map(([l, v]) => (
                              <div key={l} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 min-w-0">
                                <dt className="text-[11.5px] text-slate-500">{l}</dt>
                                <dd className="font-semibold text-slate-900 dark:text-white truncate">{v}</dd>
                              </div>
                            ))}
                          </dl>
                          {a.subjectBreakdown && typeof a.subjectBreakdown === 'object' && Object.keys(a.subjectBreakdown).length > 1 && (
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(a.subjectBreakdown as Record<string, any>).map(([sub, d]) => (
                                <span key={sub} className={`text-[12px] px-2 py-0.5 rounded-full ${scoreTone(d.accuracy ?? 0)}`}>{sub}: {num(d.accuracy ?? 0, lang)}%</span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
                {quizAttempts.length > historyLimit && (
                  <button onClick={() => setHistoryLimit((n) => n + 30)} className="self-center h-10 px-5 rounded-full border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
                    {tr('Show more', 'थप हेर्नुहोस्')}
                  </button>
                )}
              </>
            )}
          </section>

          {/* 7. What to practise next */}
          {recommendedQuizzesList.length > 0 && (
            <section className={`${panel} p-5 sm:p-6 flex flex-col gap-3`}>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-600" /> {tr('Practise next', 'अब यो अभ्यास गर्नुहोस्')}
              </h2>
              {recommendedQuizzesList.slice(0, 3).map(({ quizSet }) => (
                <div key={quizSet.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-sky-50/70 dark:bg-slate-800/60">
                  <span className="text-[14px] font-semibold text-slate-900 dark:text-white line-clamp-2">{quizSet.title}</span>
                  <button
                    onClick={() => (onStartQuiz ? onStartQuiz(quizSet.id) : onNavigateTab?.('quizzes'))}
                    className="shrink-0 h-9 px-4 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-[13px] font-semibold"
                  >
                    {tr('Start', 'सुरु')}
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

    </div>
  );
};
