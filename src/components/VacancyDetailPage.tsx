import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  X,
  Share2,
  CalendarPlus,
  ShieldCheck,
  FileText,
  Bookmark,
  Flag,
  GraduationCap,
  Cake,
  BookOpen,
  MapPin,
  Briefcase,
  Users,
  Banknote,
  Layers,
  Receipt,
  Globe,
  UserPlus,
  PenLine,
  Upload,
  Wallet,
  Printer,
  ExternalLink,
  HelpCircle
} from 'lucide-react';
import { Vacancy, UserProfile, Language } from '../types';
import { NOT_SPECIFIED } from '../utils/vacancyUtils';
import './characters/characters.css';
import { setPageSEO, setJobPostingSchema } from '../utils/seo';
import { num, L, matchScore, nepalToday } from '../utils/ui';
import { getVacancyStatus } from './vacancy/status';
import { useCanSeeMatch } from './vacancy/useCanSeeMatch';
import { ROLE_TINT, vacancyRole } from './vacancy/role';
import { Character } from './characters/Character';
import { SketchRing } from './dashboard/ReportCard';
import { VacancyReportModal } from './VacancyReportModal';
import { CAT_NP, DaysBadge, dayMonth, TONE_COLOR, dayTone, deadlineLine, levelShort, postsOf, qualShort, salaryShort } from './vacancies/parts';

interface VacancyDetailPageProps {
  vacancy: Vacancy;
  userProfile?: UserProfile;
  lang: Language;
  onBack: () => void;
  onBookmark: (vacancy: Vacancy) => void;
  isBookmarked: boolean;
  onOpenMatchModal?: () => void;
  onOpenSyllabus?: () => void;
  /** Opens the sign-in modal (used by the guest match prompt). */
  onOpenAuth?: () => void;
}


const has = (v?: string | null) => !!v && v.trim() !== '' && v !== 'undefined' && v !== NOT_SPECIFIED;
const hostOf = (u?: string) => {
  try {
    return u ? new URL(u).host.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
};

const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_NP = ['जन', 'फेब', 'मार्च', 'अप्रि', 'मे', 'जुन', 'जुला', 'अग', 'सेप', 'अक्टो', 'नोभे', 'डिसे'];

/** Tiny tear-off calendar page for a date in the timeline. */
const MiniDate: React.FC<{ date?: string; lang: Language; done: boolean; color: string }> = ({ date, lang, done, color }) => {
  const d = date ? new Date(date) : null;
  const ok = d && !Number.isNaN(d.getTime());
  return (
    <div className="w-12 shrink-0 rounded-xl overflow-hidden bg-white border-2 border-ink text-center dark:bg-slate-900 dark:border-slate-200">
      <div className="text-[10.5px] font-bold text-white py-0.5" style={{ background: ok ? (done ? '#98a2b3' : color) : '#cbd5e1' }}>
        {ok ? (lang === 'np' ? MON_NP : MON_EN)[d!.getMonth()] : '—'}
      </div>
      <div className="font-display font-bold text-[18px] leading-[26px] text-ink dark:text-white">{ok ? num(d!.getDate(), lang) : '?'}</div>
    </div>
  );
};

export const VacancyDetailPage: React.FC<VacancyDetailPageProps> = ({
  vacancy,
  userProfile,
  lang,
  onBack,
  onBookmark,
  isBookmarked,
  onOpenSyllabus,
  onOpenAuth
}) => {
  const tr = L(lang);
  const np = lang === 'np';
  const [copied, setCopied] = useState(false);
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    const slug = vacancy.slug || vacancy.id;
    setPageSEO({
      title: `${vacancy.position || vacancy.title} Vacancy 2026 – SarkariSajha`,
      description: `Official Nepal Government vacancy notice for ${vacancy.title} by ${vacancy.organization || vacancy.org}. Min qualification: ${vacancy.qualification || vacancy.qualifications?.minLevel}. Application deadline: ${vacancy.application_deadline || vacancy.deadline || 'Active'}.`,
      canonicalUrl: typeof window !== 'undefined' ? `${window.location.origin}/vacancies/${slug}` : undefined,
      ogType: 'article'
    });
    setJobPostingSchema(vacancy);
  }, [vacancy]);

  // Ticks on the "documents ready" list are kept on this device only.
  const docsKey = `ss_docs_ready_${vacancy.id}`;
  const [ready, setReady] = useState<number[]>([]);
  useEffect(() => {
    try {
      setReady(JSON.parse(localStorage.getItem(docsKey) || '[]'));
    } catch {
      setReady([]);
    }
  }, [docsKey]);
  const toggleDoc = (i: number) => {
    setReady((cur) => {
      const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i];
      try {
        localStorage.setItem(docsKey, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  };

  const canSeeMatch = useCanSeeMatch(userProfile);
  const m = canSeeMatch && userProfile ? matchScore(vacancy, userProfile) : null;

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${vacancy.title} - SarkariSajha`, url });
        return;
      }
    } catch {
      /* fall through to copy */
    }
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const remind = () => {
    const title = encodeURIComponent(`Deadline: ${vacancy.title} (${vacancy.shortOrg || vacancy.org || vacancy.organization})`);
    const details = encodeURIComponent(`Official link: ${vacancy.official_source_url || vacancy.applyUrl || ''}`);
    const d = (vacancy.application_deadline || '').replace(/-/g, '');
    const dates = d ? `&dates=${d}T090000Z/${d}T170000Z` : '';
    window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}${dates}`, '_blank', 'noopener,noreferrer');
  };

  // Apply goes straight to the official application portal; the notice PDF is linked separately.
  const applyHref = vacancy.applyUrl || vacancy.official_source_url;
  const noticeHref = vacancy.official_source_url && vacancy.official_source_url !== applyHref ? vacancy.official_source_url : undefined;
  const posts = postsOf(vacancy);
  const fee = vacancy.application_fee ?? vacancy.fee ?? 0;
  const st = getVacancyStatus(vacancy);
  const tone = dayTone(st);
  const toneC = TONE_COLOR[tone];
  const deadline = st.deadline;
  const closed = st.state === 'closed';
  const match = m?.score ?? 0;
  const qual = vacancy.qualification || vacancy.qualifications?.minLevel || vacancy.minQualification || NOT_SPECIFIED;
  const minAge = vacancy.age_requirement?.min ?? vacancy.qualifications?.minAge ?? 18;
  const maxAge = vacancy.age_requirement?.maxMale ?? vacancy.qualifications?.maxAge ?? 35;
  const maxFemale = vacancy.age_requirement?.maxFemale;
  const levelFull = vacancy.job_level || vacancy.level;
  const level = levelShort(levelFull, lang);
  const pay = salaryShort(vacancy.salary, lang);
  const role = vacancyRole(vacancy);
  const org = vacancy.organization || vacancy.org;

  // Picture tiles: one fact each.
  const tiles: { cls: string; Icon: React.ElementType; color: string; big: string; label: string; hint?: string }[] = [
    { cls: 'mint', Icon: Users, color: '#12803f', big: num(posts, lang), label: posts === 1 ? tr('Seat', 'पद') : tr('Seats', 'पद संख्या') },
    ...(pay
      ? [{ cls: 'peach', Icon: Banknote, color: '#c2410c', big: pay, label: tr('Salary a month', 'मासिक तलब'), hint: tr('+ allowances', '+ भत्ता') }]
      : []),
    ...(level ? [{ cls: 'lav', Icon: Layers, color: '#be185d', big: level, label: tr('Job level', 'तह'), hint: levelFull !== level ? levelFull : undefined }] : []),
    { cls: 'blue', Icon: Receipt, color: '#2563a8', big: fee > 0 ? tr(`Rs ${fee.toLocaleString()}`, `रु ${num(fee.toLocaleString(), lang)}`) : tr('Free', 'निःशुल्क'), label: tr('Form fee', 'दस्तुर') },
    { cls: 'mint', Icon: Cake, color: '#12803f', big: num(`${minAge}–${maxAge}`, lang), label: tr('Age (years)', 'उमेर (वर्ष)'), hint: maxFemale && maxFemale !== maxAge ? tr(`Women up to ${maxFemale}`, `महिला ${num(maxFemale, lang)} सम्म`) : undefined },
    { cls: 'blue', Icon: MapPin, color: '#2563a8', big: vacancy.province === 'All Nepal' ? tr('All Nepal', 'सबै नेपाल') : vacancy.province || '—', label: tr('Where', 'कहाँ') }
  ];

  // "Can I apply?" checklist. ok = true/false only for a signed-in user's real profile.
  const fields = (vacancy.eligibleFields || vacancy.qualifications?.fields || []).filter((f) => has(f) && !/^(any|as per notice|any discipline)$/i.test(f));
  const qualText = (vacancy as { qualificationText?: string }).qualificationText || vacancy.required_field;
  const checks: { Icon: React.ElementType; label: string; value: string; detail?: string; ok?: boolean }[] = [
    { Icon: GraduationCap, label: tr('Study', 'पढाइ'), value: tr(`At least ${qualShort(qual, lang)}`, `कम्तीमा ${qualShort(qual, lang)}`), detail: has(qualText) ? qualText : undefined, ok: m?.qualOk },
    {
      Icon: Cake,
      label: tr('Age', 'उमेर'),
      value: tr(`${minAge} to ${maxAge} years old`, `${num(minAge, lang)} देखि ${num(maxAge, lang)} वर्ष`),
      detail: vacancy.age_requirement?.description,
      ok: m?.ageOk
    },
    ...(fields.length ? [{ Icon: BookOpen, label: tr('Subject', 'विषय'), value: fields.join(', '), ok: m?.fieldOk }] : []),
    ...(vacancy.province && vacancy.province !== 'All Nepal'
      ? [{ Icon: MapPin, label: tr('Province', 'प्रदेश'), value: tr(`For ${vacancy.province}`, `${vacancy.province} का लागि`), ok: m?.provOk }]
      : []),
    ...(has(vacancy.experience) && !/not specified/i.test(vacancy.experience || '')
      ? [{ Icon: Briefcase, label: tr('Experience', 'अनुभव'), value: String(vacancy.experience) }]
      : []),
    { Icon: Flag, label: tr('Citizenship', 'नागरिकता'), value: tr('Nepali citizen', 'नेपाली नागरिक') }
  ];
  const failed = checks.filter((c) => c.ok === false);
  const verdict = !m
    ? {
        pose: 'think' as const,
        text: tr('Check these things. If all are true for you, you can apply!', 'यी कुरा जाँच्नुहोस्। सबै मिले भने तपाईं दरखास्त दिन सक्नुहुन्छ!')
      }
    : failed.length === 0
      ? { pose: 'cheer' as const, text: tr('Yes! Your profile fits this job.', 'हो! तपाईंको प्रोफाइल यो जागिरसँग मिल्छ।') }
      : {
          pose: 'read' as const,
          text: tr(
            `Careful: your ${failed.map((f) => f.label.toLowerCase()).join(' and ')} may not fit.`,
            `ध्यान दिनुहोस्: तपाईंको ${failed.map((f) => f.label).join(' र ')} नमिल्न सक्छ।`
          )
        };

  const today = nepalToday();
  const dates = [
    { label: tr('Form opens', 'दरखास्त खुल्ने'), date: vacancy.application_start_date || vacancy.published_at },
    { label: tr('Last date to apply', 'दरखास्त दिने अन्तिम मिति'), date: deadline, key: true },
    { label: tr('Written exam', 'लिखित परीक्षा'), date: vacancy.exam_date || vacancy.examDate },
    { label: tr('Interview & result', 'अन्तर्वार्ता र नतिजा'), date: undefined }
  ].map((s) => ({ ...s, done: !!s.date && s.date.slice(0, 10) < today }));

  const host = hostOf(applyHref);
  const steps: { Icon: React.ElementType; title: string; text?: string; tint: string; color: string }[] = [
    { Icon: Globe, title: tr('Open the official website', 'आधिकारिक वेबसाइट खोल्नुहोस्'), text: host || undefined, tint: '#e3eef9', color: '#2563a8' },
    { Icon: UserPlus, title: tr('Make an account or log in', 'खाता बनाउनुहोस् वा लग इन गर्नुहोस्'), tint: '#ffe9f0', color: '#be185d' },
    {
      Icon: PenLine,
      title: tr('Fill in the form', 'फारम भर्नुहोस्'),
      text: has(vacancy.application_instructions) ? vacancy.application_instructions : undefined,
      tint: '#fbe5d8',
      color: '#c2410c'
    },
    { Icon: Upload, title: tr('Upload your documents', 'कागजात अपलोड गर्नुहोस्'), text: vacancy.required_documents?.length ? tr('See the list below', 'तलको सूची हेर्नुहोस्') : undefined, tint: '#dff1e1', color: '#12803f' },
    ...(fee > 0
      ? [{ Icon: Wallet, title: tr(`Pay the fee: Rs ${fee.toLocaleString()}`, `दस्तुर तिर्नुहोस्: रु ${num(fee.toLocaleString(), lang)}`), tint: '#e3eef9', color: '#2563a8' }]
      : []),
    {
      Icon: Printer,
      title: tr('Save the receipt, print the admit card later', 'रसिद राख्नुहोस्, पछि प्रवेशपत्र प्रिन्ट गर्नुहोस्'),
      tint: '#ffe9f0',
      color: '#be185d'
    }
  ];

  const docs = vacancy.required_documents || [];
  const readyCount = docs.filter((_, i) => ready.includes(i)).length;

  const syllabus = vacancy.syllabusPoints?.length ? vacancy.syllabusPoints : vacancy.syllabusSummary || [];
  const QUOTA_COLORS = ['#3e7cc4', '#e06b8b', '#e8920c', '#12a150', '#8b5cf6', '#0ea5a4', '#94a3b8'];
  const quotas = vacancy.category_requirements
    ? ([
        [tr('Open to all', 'खुला'), vacancy.category_requirements.open],
        [tr('Women', 'महिला'), vacancy.category_requirements.female],
        [tr('Janajati', 'जनजाति'), vacancy.category_requirements.janajati],
        [tr('Madhesi', 'मधेसी'), vacancy.category_requirements.madhesi],
        [tr('Dalit', 'दलित'), vacancy.category_requirements.dalit],
        [tr('Disabled', 'अपाङ्ग'), vacancy.category_requirements.apanga],
        [tr('Backward region', 'पिछडिएको क्षेत्र'), vacancy.category_requirements.pichhadiye]
      ]
        .map(([k, v], i) => [k, v, QUOTA_COLORS[i]])
        .filter(([, v]) => typeof v === 'number' && (v as number) > 0) as [string, number, string][])
    : [];
  const quotaTotal = quotas.reduce((a, [, v]) => a + v, 0) || 1;

  const sectionTitle = 'font-display text-[20px] font-bold tracking-[-0.01em] text-ink dark:text-white flex items-center gap-2';
  const actionBtn =
    'h-11 px-4 inline-flex items-center justify-center gap-2 rounded-full border-2 text-[14px] font-semibold transition border-slate-200 bg-white text-ink hover:border-slate-400 dark:bg-slate-900 dark:text-white dark:border-slate-700';

  return (
    <div className="flex flex-col gap-5 pt-6 pb-6 min-w-0 max-w-full [overflow-wrap:anywhere]">
      <button
        onClick={onBack}
        className="self-start inline-flex items-center gap-1.5 h-11 px-4 rounded-full border-2 border-slate-200 bg-white text-[14px] font-medium text-ink hover:border-slate-400 transition dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        {tr('All jobs', 'सबै जागिर')}
      </button>

      {/* HERO: what the job is, how long is left, and the official link */}
      <header className="rc-paper p-5 sm:p-7 mt-2 flex flex-col gap-5">
        <span className="rc-tape" style={{ ['--tape' as string]: '#ffd6a8' } as React.CSSProperties} />
        <div className="flex items-start gap-4 min-w-0">
          <div className="min-w-0 flex-1 flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              <span className="text-[12.5px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200">
                {np ? CAT_NP[vacancy.category] || vacancy.category : vacancy.category}
              </span>
              <span className="text-[12.5px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1 dark:bg-emerald-500/10 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" /> {tr('Verified notice', 'प्रमाणित सूचना')}
              </span>
              {has(vacancy.noticeNumber) && (
                <span className="text-[12.5px] px-2.5 py-1 rounded-full border border-dashed border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  {tr('Notice No.', 'विज्ञापन नं.')} {vacancy.noticeNumber}
                </span>
              )}
            </div>
            <h1 className="font-display font-bold tracking-[-0.025em] leading-[1.1] text-ink dark:text-white text-[25px] sm:text-[36px] [text-wrap:balance] max-w-[820px]">
              {np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}
            </h1>
            <p className="text-[14.5px] text-slate-600 dark:text-slate-300">
              {org}
              {has(vacancy.department) && <span className="hidden sm:inline text-slate-400"> · {vacancy.department}</span>}
            </p>
          </div>
          <div
            className={`shrink-0 w-[84px] h-[84px] sm:w-[150px] sm:h-[150px] rounded-full overflow-hidden flex items-end justify-center ring-4 ring-white dark:ring-slate-800 ${closed ? 'grayscale-[40%] opacity-80' : ''}`}
            style={{ background: ROLE_TINT[role] }}
            aria-hidden
          >
            <img src={`/illustrations/roles/${role}.svg`} alt="" decoding="async" className="w-full h-full translate-y-[6px] ss-float-slow" />
          </div>
        </div>

        {/* Countdown + apply */}
        <div
          className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-[22px] p-4 sm:p-5"
          style={{ background: `color-mix(in srgb, ${toneC.soft} 85%, transparent)` }}
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <DaysBadge status={st} lang={lang} large />
            <div className="min-w-0">
              <p className="font-display text-[19px] sm:text-[22px] font-bold leading-tight" style={{ color: toneC.fg }}>
                <span className="dark:brightness-150">{deadlineLine(st, lang)}</span>
              </p>
              <p className="rc-hand text-[16px] sm:text-[17px] text-slate-700 dark:text-slate-200 mt-1">
                {closed
                  ? tr('This one is over. Save it to know about the next round.', 'यो सकियो। अर्को पटकका लागि सेभ गर्नुहोस्।')
                  : tone === 'good'
                    ? tr('You have time, but don’t wait for the last day!', 'समय छ, तर अन्तिम दिन नपर्खनुहोस्!')
                    : tr('Hurry — apply today!', 'छिटो गर्नुहोस् — आजै दरखास्त दिनुहोस्!')}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:w-[260px] shrink-0">
            {closed ? (
              <button disabled className="h-14 px-5 rounded-full bg-slate-200 text-slate-500 text-[16px] font-semibold cursor-not-allowed dark:bg-slate-800 dark:text-slate-400">
                {tr('Applications closed', 'दरखास्त बन्द भयो')}
              </button>
            ) : applyHref ? (
              <a
                href={applyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-14 px-5 rounded-full bg-[#12a150] hover:bg-[#0e8a44] text-white text-[16px] font-bold inline-flex items-center justify-center gap-2 border-2 border-ink shadow-[3px_3px_0_#0b1220] transition active:translate-y-px dark:border-white dark:shadow-[3px_3px_0_#e2e8f0]"
              >
                {tr('Apply on official site', 'आधिकारिक साइटमा दरखास्त')}
                <ExternalLink className="w-5 h-5" />
              </a>
            ) : null}
            {noticeHref && (
              <a href={noticeHref} target="_blank" rel="noopener noreferrer" className={actionBtn}>
                <FileText className="w-4 h-4" />
                {tr('Read the official notice', 'आधिकारिक सूचना पढ्नुहोस्')}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onBookmark(vacancy)}
            aria-pressed={isBookmarked}
            className={`${actionBtn} ${isBookmarked ? '!border-[#f97316] !bg-[#fff1e6] !text-[#c2410c] dark:!bg-[#3a2620] dark:!text-[#fdba74]' : ''}`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            {isBookmarked ? tr('Saved', 'सुरक्षित') : tr('Save', 'सेभ')}
          </button>
          <button onClick={share} className={actionBtn}>
            <Share2 className="w-4 h-4" />
            {copied ? tr('Link copied', 'लिंक कपी भयो') : tr('Share', 'सेयर')}
          </button>
          {!closed && (
            <button onClick={remind} className={actionBtn}>
              <CalendarPlus className="w-4 h-4" />
              {tr('Remind me', 'सम्झाउनुहोस्')}
            </button>
          )}
          <button onClick={() => setShowReport(true)} className={`${actionBtn} !text-rose-700 dark:!text-rose-300`}>
            <Flag className="w-4 h-4" />
            {tr('Report a mistake', 'गल्ती रिपोर्ट')}
          </button>
        </div>
      </header>

      {/* KEY FACTS as picture tiles */}
      <div className="grid grid-cols-2 sm:[grid-template-columns:repeat(auto-fit,minmax(150px,1fr))] gap-3">
        {tiles.map((t, i) => (
          <div key={t.label} className={`rc-tile ${t.cls} rc-pop min-w-0`} style={{ animationDelay: `${i * 50}ms` }} title={t.hint}>
            <t.Icon className="w-7 h-7" style={{ color: t.color }} strokeWidth={2} />
            <span className={`rc-big mt-1 max-w-full ${t.big.length > 9 ? 'text-[20px]' : t.big.length > 6 ? 'text-[24px]' : 'text-[32px]'}`}>{t.big}</span>
            <span className="text-[13.5px] font-semibold text-slate-700 dark:text-slate-200">{t.label}</span>
            {t.hint && <span className="text-[11.5px] text-slate-500 dark:text-slate-400 line-clamp-2">{t.hint}</span>}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {/* CAN I APPLY? */}
          <section className="rc-paper p-5 sm:p-6 flex flex-col gap-4">
            <h2 className={sectionTitle}>
              <HelpCircle className="w-6 h-6 text-[#ea580c]" /> {tr('Can I apply?', 'के म दरखास्त दिन सक्छु?')}
            </h2>
            <div className="flex items-end gap-3 rc-pop">
              <span className="shrink-0 -mb-1 hidden min-[400px]:block">
                <Character pose={verdict.pose} size={92} />
              </span>
              <div className="rc-say flex-1 min-w-0">
                <p className="rc-hand text-[17px] sm:text-[19px] leading-snug">{verdict.text}</p>
                {!m && onOpenAuth && (
                  <button onClick={onOpenAuth} className="mt-2 text-[13.5px] font-semibold text-sky-700 dark:text-sky-400 hover:underline">
                    {tr('Sign in and I will check for you →', 'साइन इन गर्नुहोस्, म जाँचिदिन्छु →')}
                  </button>
                )}
              </div>
              {m && (
                <SketchRing value={match} size={92} label={tr(`${match}% match`, `${num(match, lang)}% मिलान`)}>
                  <div>
                    <div className="rc-big text-[22px]">{num(match, lang)}%</div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400">{tr('match', 'मिलान')}</div>
                  </div>
                </SketchRing>
              )}
            </div>
            <ul className="flex flex-col gap-2">
              {checks.map((c) => (
                <li
                  key={c.label}
                  className={`flex items-start gap-3 rounded-2xl px-3.5 py-3 ${
                    c.ok === false ? 'bg-rose-50 dark:bg-rose-500/10' : c.ok ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-white/80 dark:bg-slate-900/60'
                  }`}
                >
                  <span className="w-10 h-10 shrink-0 rounded-xl bg-sky-50 dark:bg-slate-800 grid place-items-center">
                    <c.Icon className="w-5 h-5 text-ink dark:text-white" strokeWidth={2} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">{c.label}</span>
                    <span className="block text-[15px] font-semibold text-ink dark:text-white leading-snug">{c.value}</span>
                    {c.detail && c.detail !== c.value && <span className="block mt-0.5 text-[13px] text-slate-600 dark:text-slate-300">{c.detail}</span>}
                  </span>
                  <span
                    className={`w-8 h-8 shrink-0 rounded-full grid place-items-center ${
                      c.ok === false ? 'bg-rose-500 text-white' : c.ok ? 'bg-[#12a150] text-white' : 'border-2 border-dashed border-slate-300 text-slate-400 dark:border-slate-600'
                    }`}
                    aria-label={c.ok === false ? tr('Does not fit', 'मिल्दैन') : c.ok ? tr('Fits', 'मिल्छ') : tr('Check yourself', 'आफैं जाँच्नुहोस्')}
                  >
                    {c.ok === false ? <X className="w-4 h-4" strokeWidth={3} /> : c.ok ? <Check className="w-4 h-4" strokeWidth={3} /> : <span className="text-[13px] font-bold">?</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* HOW TO APPLY */}
          <section className="rc-paper p-5 sm:p-6 flex flex-col gap-4">
            <h2 className={sectionTitle}>
              <PenLine className="w-6 h-6 text-[#2563a8]" /> {tr('How to apply', 'कसरी दरखास्त दिने')}
            </h2>
            <ol className="flex flex-col">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className="vc-step-num">{num(i + 1, lang)}</span>
                    {i < steps.length - 1 && <span className="flex-1 w-0 border-l-2 border-dashed border-slate-300 dark:border-slate-600 min-h-4 my-1" />}
                  </div>
                  <div className="flex items-start gap-3 pb-4 min-w-0 flex-1">
                    <span className="w-11 h-11 shrink-0 rounded-2xl grid place-items-center" style={{ background: s.tint }}>
                      <s.Icon className="w-6 h-6" style={{ color: s.color }} strokeWidth={2} />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-[15.5px] font-semibold text-ink dark:text-white leading-snug">{s.title}</p>
                      {s.text && <p className="mt-0.5 text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">{s.text}</p>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            {!closed && applyHref && (
              <a
                href={applyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start h-12 px-6 rounded-full bg-ink hover:bg-black text-white text-[15px] font-semibold inline-flex items-center gap-2 transition dark:bg-white dark:text-ink"
              >
                {tr('Start on the official site', 'आधिकारिक साइटमा सुरु गर्नुहोस्')} <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </section>

          {/* DOCUMENTS checklist */}
          {docs.length > 0 && (
            <section className="rc-paper p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className={sectionTitle}>
                  <FileText className="w-6 h-6 text-[#12803f]" /> {tr('Papers you need', 'चाहिने कागजात')}
                </h2>
                <span className="rc-hand text-[16px] text-[#12803f] dark:text-emerald-300">
                  {tr(`${readyCount} of ${docs.length} ready`, `${num(docs.length, lang)} मध्ये ${num(readyCount, lang)} तयार`)}
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-[#12a150] transition-all duration-500" style={{ width: `${(readyCount / docs.length) * 100}%` }} />
              </div>
              <p className="-mt-1 text-[13px] text-slate-500 dark:text-slate-400">{tr('Tap each one when you have it ready.', 'तयार भएपछि हरेकमा थिच्नुहोस्।')}</p>
              <ul className="flex flex-col gap-2">
                {docs.map((doc, i) => {
                  const on = ready.includes(i);
                  return (
                    <li key={i}>
                      <button type="button" onClick={() => toggleDoc(i)} aria-pressed={on} className={`vc-check ${on ? 'done' : ''}`}>
                        <span className="vc-box">{on && <Check className="w-4 h-4" strokeWidth={3.5} />}</span>
                        <span className={`text-[14.5px] font-medium ${on ? 'text-emerald-800 dark:text-emerald-200' : 'text-ink dark:text-white'}`}>{doc}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {syllabus.length > 0 && (
            <section className="rc-paper p-5 sm:p-6">
              <div className="flex justify-between items-center mb-2 gap-3 flex-wrap">
                <h2 className={sectionTitle}>
                  <BookOpen className="w-6 h-6 text-[#be185d]" /> {tr('What the exam asks', 'परीक्षामा के सोधिन्छ')}
                </h2>
                {onOpenSyllabus && (
                  <button onClick={onOpenSyllabus} className="h-11 px-4 rounded-full bg-ink text-white text-[14px] font-semibold dark:bg-white dark:text-ink">
                    {tr('Open syllabus', 'पाठ्यक्रम हेर्नुहोस्')}
                  </button>
                )}
              </div>
              <ol>
                {syllabus.map((pt, i) => (
                  <li key={i} className="flex gap-3 py-3 border-t border-dashed border-slate-200 dark:border-slate-700 text-[14.5px] text-slate-800 dark:text-slate-200">
                    <span className="w-7 h-7 shrink-0 rounded-full bg-[#ffe9f0] text-[#be185d] grid place-items-center text-[13px] font-bold dark:bg-[#3a1f2a] dark:text-pink-300">
                      {num(i + 1, lang)}
                    </span>
                    <span className="pt-0.5">{pt}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* RIGHT: dates, seat split, source */}
        <aside className="flex flex-col gap-5 min-w-0 lg:sticky lg:top-24">
          <section className="rc-paper p-5 flex flex-col gap-3">
            <h2 className={sectionTitle}>
              <CalendarPlus className="w-6 h-6 text-[#ea580c]" /> {tr('Important dates', 'मुख्य मितिहरू')}
            </h2>
            <ol className="flex flex-col gap-2.5">
              {dates.map((s, i) => (
                <li
                  key={i}
                  className={`flex items-center gap-3 rounded-2xl p-2 ${s.key && !closed ? 'bg-white ring-2 ring-offset-0 dark:bg-slate-900' : ''}`}
                  style={s.key && !closed ? { ['--tw-ring-color' as string]: toneC.bar } as React.CSSProperties : undefined}
                >
                  <MiniDate date={s.date} lang={lang} done={s.done} color={s.key ? toneC.bar : '#3e7cc4'} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-semibold text-ink dark:text-white leading-snug">{s.label}</div>
                    <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                      {s.date ? (s.done ? tr('Done', 'भइसक्यो') : dayMonth(s.date, lang)) : tr('Will be told later', 'पछि जानकारी हुने')}
                    </div>
                  </div>
                  {s.done && <Check className="w-5 h-5 text-[#12a150] shrink-0" strokeWidth={3} />}
                </li>
              ))}
            </ol>
          </section>

          {quotas.length > 0 && (
            <section className="rc-paper p-5 flex flex-col gap-3">
              <h2 className={sectionTitle}>
                <Users className="w-6 h-6 text-[#12803f]" /> {tr('Who gets the seats', 'पद कसका लागि')}
              </h2>
              <div className="flex h-5 rounded-full overflow-hidden ring-2 ring-white dark:ring-slate-900" role="img" aria-label={tr('Seat split', 'पद बाँडफाँड')}>
                {quotas.map(([k, v, c]) => (
                  <div key={k} style={{ width: `${(v / quotaTotal) * 100}%`, background: c }} />
                ))}
              </div>
              <ul className="grid grid-cols-2 gap-2">
                {quotas.map(([k, v, c]) => (
                  <li key={k} className="flex items-center gap-2 rounded-xl bg-white/80 px-2.5 py-2 dark:bg-slate-900/60">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: c }} />
                    <span className="font-display font-bold text-[17px] text-ink dark:text-white">{num(v, lang)}</span>
                    <span className="text-[12.5px] text-slate-600 dark:text-slate-300 truncate">{k}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 leading-normal flex gap-2 px-1">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-px text-[#059669]" />
            <span>
              {tr(
                `Source: ${vacancy.official_source_name || vacancy.shortOrg || vacancy.organization}. SarkariSajha is not a government office. Always apply on the official website.`,
                `स्रोत: ${vacancy.official_source_name || vacancy.shortOrg || vacancy.organization}। सरकारी साझा सरकारी निकाय होइन। सधैं आधिकारिक वेबसाइटमा दरखास्त दिनुहोस्।`
              )}
            </span>
          </p>
        </aside>
      </div>

      <VacancyReportModal
        isOpen={showReport}
        onClose={() => setShowReport(false)}
        lang={lang}
        vacancy={vacancy}
        userEmail={userProfile?.email}
        userId={userProfile?.id}
      />
    </div>
  );
};
