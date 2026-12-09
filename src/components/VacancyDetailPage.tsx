import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Share2, CalendarPlus, ShieldCheck, UserRound, FileText } from 'lucide-react';
import { Vacancy, UserProfile, Language } from '../types';
import { NOT_SPECIFIED } from '../utils/vacancyUtils';
import './characters/characters.css';
import { setPageSEO, setJobPostingSchema } from '../utils/seo';
import { num, L, fmtDate, matchScore } from '../utils/ui';
import { getVacancyStatus, statusChipClass, statusLabel } from './vacancy/status';
import { useCanSeeMatch } from './vacancy/useCanSeeMatch';
import { ROLE_TINT, vacancyRole } from './vacancy/role';

// Calm surface used for every section on this page.
const CARD = 'bg-white border border-slate-200 rounded-xl dark:bg-slate-900 dark:border-slate-800';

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

const CAT_NP: Record<string, string> = {
  'Lok Sewa (PSC)': 'लोक सेवा',
  'Teacher Service (TSC)': 'शिक्षक सेवा',
  'Banking & Finance': 'बैंकिङ',
  'Security Forces': 'सुरक्षा निकाय',
  'Health Services': 'स्वास्थ्य सेवा',
  'Provincial Lok Sewa': 'प्रदेश लोक सेवा',
  'Local Level (Nagarpalika)': 'स्थानीय तह',
  'Public Corporation': 'संस्थान',
  'IT & Engineering': 'आईटी तथा इन्जिनियरिङ'
};

const has = (v?: string | null) => !!v && v.trim() !== '' && v !== 'undefined' && v !== NOT_SPECIFIED;

export const VacancyDetailPage: React.FC<VacancyDetailPageProps> = ({
  vacancy,
  userProfile,
  lang,
  onBack,
  onBookmark,
  isBookmarked,
  onOpenMatchModal,
  onOpenSyllabus,
  onOpenAuth
}) => {
  const tr = L(lang);
  const np = lang === 'np';
  const [copied, setCopied] = useState(false);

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
  const posts = vacancy.number_of_posts || vacancy.posts || 1;
  const fee = vacancy.application_fee ?? vacancy.fee ?? 0;
  const st = getVacancyStatus(vacancy);
  const deadline = st.deadline;
  const dl = st.days;
  const closed = st.state === 'closed';
  const match = m?.score ?? 0;
  const qual = vacancy.qualification || vacancy.qualifications?.minLevel || vacancy.minQualification || NOT_SPECIFIED;
  const minAge = vacancy.age_requirement?.min ?? vacancy.qualifications?.minAge ?? 18;
  const maxAge = vacancy.age_requirement?.maxMale ?? vacancy.qualifications?.maxAge ?? 35;
  const ageText = vacancy.age_requirement?.description || `${minAge}–${maxAge} ${tr('yrs', 'वर्ष')}`;
  const level = vacancy.job_level || vacancy.level;

  const facts: [string, string][] = [
    [tr('Level', 'तह'), has(level) ? String(level) : '—'],
    [tr('Posts', 'पद संख्या'), num(posts, lang)],
    [tr('Fee', 'दस्तुर'), fee > 0 ? `${tr('Rs ', 'रु ')}${num(fee.toLocaleString(), lang)}` : '—'],
    [tr('Age limit', 'उमेर हद'), np ? num(ageText, lang) : ageText],
    [tr('Qualification', 'आवश्यक योग्यता'), String(qual)],
    [tr('Province', 'प्रदेश'), vacancy.province || '—'],
    [tr('Salary', 'तलब'), has(vacancy.salary) ? String(vacancy.salary) : '—']
  ];

  const today = new Date().toISOString().slice(0, 10);
  const steps = [
    { label: tr('Applications open', 'दरखास्त खुला'), date: vacancy.application_start_date || vacancy.published_at },
    { label: tr('Last date to apply', 'अन्तिम मिति'), date: deadline },
    { label: tr('Written exam', 'लिखित परीक्षा'), date: vacancy.exam_date || vacancy.examDate },
    { label: tr('Interview & final result', 'अन्तर्वार्ता र नतिजा'), date: undefined }
  ].map((s) => ({ ...s, done: !!s.date && s.date.slice(0, 10) <= today }));

  // Eligibility criteria, straight from the notice.
  const maxFemale = vacancy.age_requirement?.maxFemale;
  const fields = (vacancy.eligibleFields || vacancy.qualifications?.fields || []).filter(
    (f) => has(f) && !/^(as per notice|any discipline)$/i.test(f)
  );
  const qualText = (vacancy as { qualificationText?: string }).qualificationText || vacancy.required_field;
  const eligibility: [string, string][] = [
    [tr('Minimum qualification', 'न्यूनतम योग्यता'), has(qualText) && qualText !== qual ? `${qual} — ${qualText}` : String(qual)],
    ...(fields.length ? [[tr('Subjects accepted', 'मान्य विषय'), fields.join(', ')] as [string, string]] : []),
    [
      tr('Age', 'उमेर'),
      vacancy.age_requirement?.description ||
        `${minAge}–${maxAge} ${tr('years', 'वर्ष')}${maxFemale && maxFemale !== maxAge ? tr(` (women up to ${maxFemale})`, ` (महिलाको हकमा ${maxFemale})`) : ''}`
    ],
    ...(has(vacancy.experience) ? [[tr('Experience', 'अनुभव'), String(vacancy.experience)] as [string, string]] : []),
    [tr('Citizenship', 'नागरिकता'), tr('Nepali citizen', 'नेपाली नागरिक')]
  ];

  const syllabus = vacancy.syllabusPoints?.length ? vacancy.syllabusPoints : vacancy.syllabusSummary || [];
  const quotas = vacancy.category_requirements
    ? ([
        [tr('Open', 'खुला'), vacancy.category_requirements.open],
        [tr('Female', 'महिला'), vacancy.category_requirements.female],
        [tr('Janajati', 'जनजाति'), vacancy.category_requirements.janajati],
        [tr('Madhesi', 'मधेसी'), vacancy.category_requirements.madhesi],
        [tr('Dalit', 'दलित'), vacancy.category_requirements.dalit],
        [tr('Disabled', 'अपाङ्ग'), vacancy.category_requirements.apanga],
        [tr('Backward region', 'पिछडिएको क्षेत्र'), vacancy.category_requirements.pichhadiye]
      ].filter(([, v]) => typeof v === 'number' && (v as number) > 0) as [string, number][])
    : [];

  const cardTitle = 'text-[16px] font-semibold text-slate-900 dark:text-slate-100';

  return (
    <div className="flex flex-col gap-5 pt-6 pb-6 min-w-0 max-w-full [overflow-wrap:anywhere]">
      <button
        onClick={onBack}
        className="self-start inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-[13px] text-slate-700 hover:bg-slate-50 transition dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {tr('All vacancies', 'सबै विज्ञापन')}
      </button>

      {/* Shared header */}
      <header className="ss-hero relative flex flex-col gap-2 min-w-0 p-5 sm:p-6 pr-[112px] sm:pr-[180px] min-h-[140px] sm:min-h-[176px]">
        <div
          className="absolute right-4 bottom-0 w-[92px] h-[92px] sm:w-[150px] sm:h-[150px] rounded-t-[28px] overflow-hidden flex items-end justify-center"
          style={{ background: ROLE_TINT[vacancyRole(vacancy)] }}
          aria-hidden
        >
          <img src={`/illustrations/roles/${vacancyRole(vacancy)}.svg`} alt="" className="w-full h-full translate-y-[4px] ss-float-slow" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusChipClass(st.state)}`}>{statusLabel(st, lang)}</span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {np ? CAT_NP[vacancy.category] || vacancy.category : vacancy.category}
          </span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">✓ {tr('Verified notice', 'प्रमाणित सूचना')}</span>
          {has(vacancy.noticeNumber) && (
            <span className="text-xs px-2 py-0.5 rounded-full border border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {tr('Notice No.', 'विज्ञापन नम्बर')} {vacancy.noticeNumber}
            </span>
          )}
        </div>
        <h1 className="font-display font-semibold tracking-[-0.02em] leading-[1.15] text-slate-900 dark:text-slate-100 text-[22px] sm:text-[32px] [text-wrap:balance] max-w-[820px]">
          {np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}
        </h1>
        <p className="text-[14px] text-slate-600 dark:text-slate-400">
          {vacancy.organization || vacancy.org}
          {has(vacancy.department) && <span className="text-slate-400"> · {vacancy.department}</span>}
        </p>
      </header>

      <div className="flex flex-wrap gap-5 items-start">
        {/* LEFT */}
        <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-5">
          <section className={`${CARD} p-4 sm:p-5`}>
            <h2 className={`${cardTitle} mb-3`}>{tr('At a glance', 'संक्षेपमा')}</h2>
            <dl className="grid gap-2 grid-cols-2 sm:[grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]">
              {facts.map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                  <dt className="text-[11.5px] text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="text-[14px] font-medium mt-0.5 leading-[1.35] text-slate-900 dark:text-slate-100">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Eligibility criteria */}
          <section className={`${CARD} p-4 sm:p-5 flex flex-col gap-4`}>
            <div>
              <h2 className="text-[18px] font-semibold text-slate-900 dark:text-slate-100">{tr('Eligibility criteria', 'योग्यताका आधार')}</h2>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{tr('As given in the official notice.', 'आधिकारिक सूचनाअनुसार।')}</p>
            </div>
            <ul className="flex flex-col">
              {eligibility.map(([k, v]) => (
                <li key={k} className="flex items-start gap-3 py-2.5 border-t border-slate-100 first:border-t-0 dark:border-slate-800">
                  <span className="w-5 h-5 mt-px flex-none rounded-md bg-emerald-50 text-emerald-700 inline-flex items-center justify-center dark:bg-emerald-500/10 dark:text-emerald-300">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[12.5px] text-slate-500 dark:text-slate-400">{k}</span>
                    <span className="text-[14px] font-medium text-slate-900 dark:text-slate-100">{v}</span>
                  </span>
                </li>
              ))}
            </ul>
            {closed ? (
              <button disabled className="min-h-11 px-4 rounded-lg bg-slate-100 text-slate-400 text-[14px] font-medium cursor-not-allowed dark:bg-slate-800 dark:text-slate-500">
                {tr('Applications closed', 'दरखास्त बन्द भयो')}
              </button>
            ) : applyHref ? (
              <a
                href={applyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 px-4 py-2 text-center rounded-lg bg-slate-900 text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-black transition dark:bg-slate-100 dark:text-slate-900"
              >
                {tr('Apply on the official site', 'आधिकारिक साइटमा दरखास्त दिनुहोस्')} ↗
              </a>
            ) : null}
          </section>

          {syllabus.length > 0 && (
            <section className={`${CARD} p-4 sm:p-5`}>
              <div className="flex justify-between items-baseline mb-1.5 gap-3">
                <h2 className={cardTitle}>{tr('Exam syllabus & papers', 'परीक्षा पाठ्यक्रम र पत्रहरू')}</h2>
                {onOpenSyllabus && (
                  <button onClick={onOpenSyllabus} className="text-[13px] text-slate-700 dark:text-slate-300 underline underline-offset-2 shrink-0">
                    {tr('Open syllabus', 'पाठ्यक्रम हेर्नुहोस्')}
                  </button>
                )}
              </div>
              <ol>
                {syllabus.map((pt, i) => (
                  <li key={i} className="flex gap-3 py-3 border-t border-slate-100 dark:border-slate-800 text-[14px] text-slate-800 dark:text-slate-200">
                    <span className="w-6 shrink-0 font-medium text-slate-400">{num(i + 1, lang)}</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className={`${CARD} p-4 sm:p-5`}>
            <h2 className={`${cardTitle} mb-3.5`}>{tr('Selection timeline', 'छनोट प्रक्रिया')}</h2>
            <ol>
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span
                      className="w-3 h-3 rounded-full mt-1"
                      style={{ background: s.done ? '#059669' : '#cbd5e1', boxShadow: `0 0 0 3px ${s.done ? '#d1fae5' : 'rgb(203 213 225 / 0.35)'}` }}
                    />
                    {i < steps.length - 1 && <span className="flex-1 w-px bg-slate-200 dark:bg-slate-700 min-h-6" />}
                  </div>
                  <div className="pb-4">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{s.label}</div>
                    <div className="text-[12.5px] text-slate-500 dark:text-slate-400">{s.date ? num(fmtDate(s.date), lang) : tr('To be announced', 'पछि घोषणा हुने')}</div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {(has(vacancy.application_instructions) || vacancy.required_documents?.length > 0 || quotas.length > 0) && (
            <section className={`${CARD} p-4 sm:p-5`}>
              <h2 className={`${cardTitle} mb-2`}>{tr('How to apply', 'आवेदन कसरी दिने')}</h2>
              {has(vacancy.application_instructions) && <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-400">{vacancy.application_instructions}</p>}
              {vacancy.required_documents?.length > 0 && (
                <ul className="mt-4 flex flex-col gap-2">
                  {vacancy.required_documents.map((doc, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[14px] text-slate-800 dark:text-slate-200">
                      <span className="mt-0.5 w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                      {doc}
                    </li>
                  ))}
                </ul>
              )}
              {quotas.length > 0 && (
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {quotas.map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5">
                      <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{num(v, lang)}</div>
                      <div className="text-[11.5px] text-slate-500 dark:text-slate-400">{k}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* RIGHT: sticky apply panel */}
        <aside className="flex-[1_1_300px] min-w-0 max-w-full lg:sticky lg:top-24 flex flex-col gap-3">
          <div className={`${CARD} p-4 sm:p-5 flex flex-col gap-3`}>
            {m ? (
              <div className="flex items-center gap-3.5">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: `conic-gradient(${match >= 80 ? '#059669' : '#64748b'} ${match * 3.6}deg, #e2e8f0 0)` }}
                  role="img"
                  aria-label={tr(`${match}% match`, `${num(match, lang)}% मिलान`)}
                >
                  <div className="w-[50px] h-[50px] rounded-full bg-white dark:bg-slate-900 flex items-center justify-center font-semibold text-[14px] text-slate-900 dark:text-slate-100">{num(match, lang)}%</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{tr('Profile match score', 'प्रोफाइल मिलान प्रतिशत')}</div>
                  <div className="text-sm font-medium leading-[1.35] text-slate-900 dark:text-slate-100">
                    {match >= 80
                      ? tr('Strong fit for your profile', 'तपाईंको प्रोफाइलसँग राम्रो मेल')
                      : match >= 50
                        ? tr('Partial fit — check the details', 'आंशिक मेल — विवरण जाँच्नुहोस्')
                        : tr('Your profile may not qualify', 'तपाईंको प्रोफाइल योग्य नहुन सक्छ')}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-slate-200 px-3 py-2.5 dark:border-slate-700">
                <UserRound className="w-4 h-4 shrink-0 text-slate-400" />
                <p className="flex-1 min-w-0 text-[13px] text-slate-600 dark:text-slate-400">
                  {tr('Sign in to see how well you match', 'तपाईं कति मिल्नुहुन्छ हेर्न साइन इन गर्नुहोस्')}
                </p>
                {onOpenAuth && (
                  <button
                    onClick={onOpenAuth}
                    className="shrink-0 h-8 px-3 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {tr('Sign in', 'साइन इन')}
                  </button>
                )}
              </div>
            )}
            <div className={`rounded-lg px-3 py-2.5 text-[13.5px] font-medium ${statusChipClass(st.state)}`}>
              {closed
                ? tr(`Closed on ${fmtDate(deadline)}`, `${num(fmtDate(deadline), lang)} मा बन्द भयो`)
                : Number.isFinite(dl)
                  ? tr(`Closes ${fmtDate(deadline)} · ${dl} days left`, `${num(fmtDate(deadline), lang)} मा बन्द · ${num(dl, lang)} दिन बाँकी`)
                  : tr('Open until filled', 'पद पूर्ति नभएसम्म खुला')}
            </div>
            {applyHref && !closed ? (
              <a
                href={applyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 rounded-lg bg-slate-900 text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-black transition dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {tr('Apply now', 'अहिले दरखास्त दिनुहोस्')} ↗
              </a>
            ) : null}
            {noticeHref && (
              <a
                href={noticeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 rounded-lg border border-slate-200 text-[13px] text-slate-700 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileText className="w-3.5 h-3.5" />
                {tr('Official notice', 'आधिकारिक सूचना')} ↗
              </a>
            )}
            <div className="flex gap-2">
              <button onClick={share} className="flex-1 h-10 rounded-lg border border-slate-200 text-[13px] text-slate-700 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <Share2 className="w-3.5 h-3.5" />
                {copied ? tr('Link copied', 'लिंक कपी भयो') : tr('Share', 'सेयर')}
              </button>
              <button onClick={remind} className="flex-1 h-10 rounded-lg border border-slate-200 text-[13px] text-slate-700 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                <CalendarPlus className="w-3.5 h-3.5" />
                {tr('Remind me', 'रिमाइन्डर')}
              </button>
            </div>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-normal flex gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-px text-[#059669]" />
              <span>
                {tr(
                  `Source: ${vacancy.official_source_name || vacancy.shortOrg || vacancy.organization}. SarkariSajha is not a government entity. Always apply on the official commission portal.`,
                  `स्रोत: ${vacancy.official_source_name || vacancy.shortOrg || vacancy.organization}। सरकारी साझा सरकारी निकाय होइन। सधैं आधिकारिक पोर्टलमा दरखास्त दिनुहोस्।`
                )}
              </span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
