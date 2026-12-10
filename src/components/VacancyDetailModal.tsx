import React, { useState } from 'react';
import {
  X,
  Users,
  Award,
  MapPin,
  CheckCircle2,
  XCircle,
  Sparkles,
  ExternalLink,
  Bookmark,
  FileText,
  Loader2,
  CalendarPlus,
  FileWarning,
  ShieldCheck,
  GraduationCap,
  Cake,
  BookOpen,
  Receipt,
  Banknote,
  Layers
} from 'lucide-react';
import { Vacancy, UserProfile, Language, MatchResult } from '../types';
import { VacancyReportModal } from './VacancyReportModal';
import { getVacancyStatus } from './vacancy/status';
import { ROLE_TINT, vacancyRole } from './vacancy/role';
import { SketchRing } from './dashboard/ReportCard';
import { CAT_NP, DaysBadge, TONE_COLOR, dayTone, deadlineLine, levelShort, qualShort, salaryShort } from './vacancies/parts';
import { useCanSeeMatch } from './vacancy/useCanSeeMatch';
import { L, num } from '../utils/ui';

interface VacancyDetailModalProps {
  vacancy: Vacancy;
  userProfile: UserProfile;
  lang: Language;
  onClose: () => void;
  onBookmark: (vacancy: Vacancy) => void;
  isBookmarked: boolean;
}

export const VacancyDetailModal: React.FC<VacancyDetailModalProps> = ({
  vacancy,
  userProfile,
  lang,
  onClose,
  onBookmark,
  isBookmarked
}) => {
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const canSeeMatch = useCanSeeMatch(userProfile);
  const st = getVacancyStatus(vacancy);
  const posts = vacancy.number_of_posts || vacancy.posts || 1;
  const fee = vacancy.application_fee ?? vacancy.fee ?? 0;
  const deadlineStr = st.deadline || '';
  const applyHref = vacancy.official_source_url || vacancy.applyUrl;

  // Tick / cross icons only mean something for a signed-in user's real profile.
  const Verdict: React.FC<{ ok: boolean }> = ({ ok }) =>
    !canSeeMatch ? (
      <span className="w-8 h-8 shrink-0 rounded-full border-2 border-dashed border-slate-300 text-slate-400 grid place-items-center text-[13px] font-bold dark:border-slate-600">?</span>
    ) : ok ? (
      <CheckCircle2 className="w-7 h-7 shrink-0 text-emerald-600" />
    ) : (
      <XCircle className="w-7 h-7 shrink-0 text-rose-600" />
    );

  const handleComputeMatch = async () => {
    try {
      setLoadingMatch(true);
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vacancyId: vacancy.id })
      });
      const data = await res.json();
      setMatchResult(data);
    } catch (err) {
      console.error('Failed to compute match:', err);
    } finally {
      setLoadingMatch(false);
    }
  };

  // Pre-calculated criteria check
  const levelMap: Record<string, number> = {
    'SEE/SLC': 1,
    '+2 High School': 2,
    'Bachelor Degree': 3,
    'Master Degree': 4,
    'MPhil/PhD': 5
  };

  const userLevelNum = levelMap[userProfile.qualificationLevel] || 1;
  const reqLevelNum = levelMap[vacancy.qualifications.minLevel] || 1;
  const isQualMet = userLevelNum >= reqLevelNum;
  const isProvMet = vacancy.province === 'All Nepal' || vacancy.province === userProfile.province;
  const isAgeMet = userProfile.age >= vacancy.qualifications.minAge && userProfile.age <= vacancy.qualifications.maxAge;

  const tr = L(lang);
  const np = lang === 'np';
  const tone = dayTone(st);
  const role = vacancyRole(vacancy);
  const level = levelShort(vacancy.job_level || vacancy.level, lang);
  const pay = salaryShort(vacancy.salary, lang);
  const minAge = vacancy.qualifications?.minAge ?? 18;
  const maxAge = vacancy.qualifications?.maxAge ?? 35;
  const tiles: { cls: string; Icon: React.ElementType; color: string; big: string; label: string }[] = [
    { cls: 'mint', Icon: Users, color: '#12803f', big: num(posts, lang), label: tr('Seats', 'पद संख्या') },
    { cls: 'blue', Icon: Receipt, color: '#2563a8', big: fee > 0 ? tr(`Rs ${fee}`, `रु ${num(fee, lang)}`) : tr('Free', 'निःशुल्क'), label: tr('Form fee', 'दस्तुर') },
    pay
      ? { cls: 'peach', Icon: Banknote, color: '#c2410c', big: pay, label: tr('Salary a month', 'मासिक तलब') }
      : { cls: 'lav', Icon: Layers, color: '#be185d', big: level || '—', label: tr('Job level', 'तह') },
    { cls: 'blue', Icon: MapPin, color: '#2563a8', big: vacancy.province === 'All Nepal' ? tr('All Nepal', 'सबै नेपाल') : vacancy.province || '—', label: tr('Where', 'कहाँ') }
  ];
  const checks: { Icon: React.ElementType; label: string; value: string; ok: boolean }[] = [
    { Icon: GraduationCap, label: tr('Study', 'पढाइ'), value: tr(`At least ${qualShort(vacancy.qualifications?.minLevel, lang)}`, `कम्तीमा ${qualShort(vacancy.qualifications?.minLevel, lang)}`), ok: isQualMet },
    { Icon: Cake, label: tr('Age', 'उमेर'), value: tr(`${minAge} to ${maxAge} years`, `${num(minAge, lang)} देखि ${num(maxAge, lang)} वर्ष`), ok: isAgeMet },
    ...((vacancy.qualifications?.fields || []).length
      ? [{ Icon: BookOpen, label: tr('Subject', 'विषय'), value: (vacancy.qualifications?.fields || []).join(', '), ok: true }]
      : []),
    { Icon: MapPin, label: tr('Province', 'प्रदेश'), value: vacancy.province, ok: isProvMet }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto bg-ink/40 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="rc-paper w-full max-w-3xl max-h-[92vh] overflow-y-auto overflow-x-hidden text-slate-900 dark:text-slate-100 relative flex flex-col [overflow-wrap:anywhere]">
        {/* Header: role picture, title, days-left calendar */}
        <div className="sticky top-0 z-10 bg-[#fffdf8]/95 dark:bg-[#111a2c]/95 backdrop-blur border-b-2 border-dashed border-slate-200 dark:border-slate-700 p-4 sm:p-5 flex items-start gap-3">
          <div className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-[20px] overflow-hidden flex items-end justify-center" style={{ background: ROLE_TINT[role] }} aria-hidden>
            <img src={`/illustrations/roles/${role}.svg`} alt="" decoding="async" className="w-full h-full translate-y-[3px]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-full text-[11.5px] font-semibold bg-white border border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300">
                {np ? CAT_NP[vacancy.category] || vacancy.category : vacancy.category}
              </span>
              {vacancy.noticeNumber && <span className="text-slate-500 text-[12px]">{tr('Notice No.', 'विज्ञापन नं.')} {vacancy.noticeNumber}</span>}
            </div>
            <h2 className="font-display text-[19px] sm:text-[22px] font-bold leading-snug text-ink dark:text-white">
              {np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 min-w-0">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="truncate">{vacancy.org || vacancy.organization}</span>
            </p>
            <p className="rc-hand text-[15.5px] mt-1" style={{ color: TONE_COLOR[tone].fg }}>
              {deadlineLine(st, lang)}
            </p>
          </div>
          <DaysBadge status={st} lang={lang} className="hidden min-[420px]:flex" />
          <button
            onClick={onClose}
            aria-label={tr('Close', 'बन्द गर्नुहोस्')}
            className="w-11 h-11 shrink-0 grid place-items-center rounded-full bg-white border-2 border-slate-200 text-slate-600 hover:border-slate-400 hover:text-ink transition dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 flex flex-col gap-5">
          {/* Fact tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {tiles.map((t) => (
              <div key={t.label} className={`rc-tile ${t.cls} min-w-0 !py-3`}>
                <t.Icon className="w-6 h-6" style={{ color: t.color }} strokeWidth={2} />
                <span className={`rc-big max-w-full ${t.big.length > 8 ? 'text-[18px]' : 'text-[26px]'}`}>{t.big}</span>
                <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">{t.label}</span>
              </div>
            ))}
          </div>

          {vacancy.description && (
            <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 p-4 rounded-2xl">{vacancy.description}</p>
          )}

          {/* Can I apply? */}
          <section className="flex flex-col gap-2">
            <h3 className="font-display text-[18px] font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#ea580c]" /> {tr('Can I apply?', 'के म दरखास्त दिन सक्छु?')}
            </h3>
            {checks.map((c) => (
              <div key={c.label} className="flex items-center gap-3 rounded-2xl bg-white/80 dark:bg-slate-900/60 px-3 py-2.5">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-sky-50 dark:bg-slate-800 grid place-items-center">
                  <c.Icon className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[12px] font-semibold text-slate-500 dark:text-slate-400">{c.label}</span>
                  <span className="block text-[14.5px] font-semibold">{c.value}</span>
                </span>
                <Verdict ok={c.ok} />
              </div>
            ))}
          </section>

          {/* AI Matcher */}
          <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-[#ffe9f0] text-[#be185d] grid place-items-center dark:bg-[#3a1f2a]">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h4 className="text-[15px] font-bold">{tr('AI match check', 'एआई मिलान जाँच')}</h4>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{tr('How well do you fit this job?', 'तपाईं यो जागिरसँग कति मिल्नुहुन्छ?')}</p>
                </div>
              </div>
              {!matchResult && canSeeMatch && (
                <button
                  onClick={handleComputeMatch}
                  disabled={loadingMatch}
                  className="h-11 px-4 text-[14px] font-semibold rounded-full transition flex items-center gap-2 bg-ink hover:bg-black text-white dark:bg-white dark:text-ink disabled:opacity-60"
                >
                  {loadingMatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {loadingMatch ? tr('Checking…', 'जाँच्दै…') : tr('Check my match', 'मिलान जाँच्नुहोस्')}
                </button>
              )}
            </div>
            {!canSeeMatch && (
              <p className="text-[13.5px] text-slate-600 dark:text-slate-400">{tr('Sign in and fill your profile to see how well you match.', 'तपाईं कति मिल्नुहुन्छ हेर्न साइन इन गरी प्रोफाइल भर्नुहोस्।')}</p>
            )}
            {matchResult && (
              <div className="flex flex-col gap-3 pt-1">
                <div className="flex items-center gap-4">
                  <SketchRing value={matchResult.matchScore} size={84}>
                    <span className="rc-big text-[22px]">{num(matchResult.matchScore, lang)}%</span>
                  </SketchRing>
                  <div className="rc-say flex-1 min-w-0">
                    <p className="rc-hand text-[16px] leading-snug">{matchResult.aiRecommendationRationale}</p>
                  </div>
                </div>
                {matchResult.strengths.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {matchResult.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-[13.5px] text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" /> {s}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Syllabus */}
          {vacancy.syllabusPoints?.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-display text-[18px] font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#be185d]" /> {tr('What the exam asks', 'परीक्षामा के सोधिन्छ')}
              </h3>
              {vacancy.syllabusPoints.map((pt, i) => (
                <div key={i} className="flex items-start gap-2.5 text-[14px] bg-white/80 dark:bg-slate-900/60 p-3 rounded-2xl text-slate-800 dark:text-slate-200">
                  <span className="w-7 h-7 rounded-full bg-[#ffe9f0] text-[#be185d] font-bold grid place-items-center text-[13px] shrink-0 dark:bg-[#3a1f2a] dark:text-pink-300">{num(i + 1, lang)}</span>
                  <span className="pt-0.5">{pt}</span>
                </div>
              ))}
            </section>
          )}
        </div>

        {/* Actions */}
        <div className="sticky bottom-0 bg-[#fffdf8]/95 dark:bg-[#111a2c]/95 backdrop-blur border-t-2 border-dashed border-slate-200 dark:border-slate-700 p-3 sm:p-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => onBookmark(vacancy)}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? tr('Saved', 'सुरक्षित') : tr('Save', 'सेभ')}
            className={`h-11 px-4 rounded-full text-[14px] font-semibold border-2 flex items-center gap-2 transition ${
              isBookmarked
                ? 'border-[#f97316] bg-[#fff1e6] text-[#c2410c] dark:bg-[#3a2620] dark:text-[#fdba74]'
                : 'border-slate-200 bg-white text-ink hover:border-slate-400 dark:bg-slate-900 dark:text-white dark:border-slate-700'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">{isBookmarked ? tr('Saved', 'सुरक्षित') : tr('Save', 'सेभ')}</span>
          </button>

          <button
            onClick={() => {
              const icsContent = [
                'BEGIN:VCALENDAR',
                'VERSION:2.0',
                'PRODID:-//SarkariSajha//Vacancy Deadline//EN',
                'BEGIN:VEVENT',
                `SUMMARY:Application Deadline: ${vacancy.title} (${vacancy.shortOrg})`,
                `DESCRIPTION:Apply for ${vacancy.title}. Notice No: ${vacancy.noticeNumber}. URL: ${vacancy.applyUrl}`,
                `DTSTART:${deadlineStr.replace(/-/g, '')}T090000Z`,
                `DTEND:${deadlineStr.replace(/-/g, '')}T180000Z`,
                'STATUS:CONFIRMED',
                'END:VEVENT',
                'END:VCALENDAR'
              ].join('\r\n');

              const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `SarkariSajha_Deadline_${vacancy.noticeNumber || vacancy.id}.ics`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }}
            title={tr('Add deadline to your calendar', 'अन्तिम मिति क्यालेन्डरमा राख्नुहोस्')}
            aria-label={tr('Add to calendar', 'क्यालेन्डरमा राख्नुहोस्')}
            className="h-11 px-4 rounded-full text-[14px] font-semibold bg-white text-ink border-2 border-slate-200 hover:border-slate-400 flex items-center gap-2 transition dark:bg-slate-900 dark:text-white dark:border-slate-700"
          >
            <CalendarPlus className="w-4 h-4" />
            <span className="hidden sm:inline">{tr('Calendar', 'क्यालेन्डर')}</span>
          </button>

          <button
            onClick={() => setShowReportModal(true)}
            title={tr('Report a mistake or broken link', 'गल्ती वा बिग्रेको लिंक रिपोर्ट गर्नुहोस्')}
            aria-label={tr('Report a mistake', 'गल्ती रिपोर्ट')}
            className="h-11 px-4 rounded-full text-[14px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 flex items-center gap-2 transition dark:bg-rose-500/10 dark:text-rose-300"
          >
            <FileWarning className="w-4 h-4" />
            <span className="hidden sm:inline">{tr('Report', 'रिपोर्ट')}</span>
          </button>

          <a
            href={applyHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[180px] h-12 px-5 text-[15px] font-bold rounded-full transition flex items-center justify-center gap-2 bg-[#12a150] hover:bg-[#0e8a44] text-white border-2 border-ink shadow-[3px_3px_0_#0b1220] dark:border-white dark:shadow-[3px_3px_0_#e2e8f0]"
          >
            <span className="truncate">{tr('Apply on official site', 'आधिकारिक साइटमा दरखास्त')}</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>
        </div>
      </div>

      {/* Vacancy Verification Report Modal */}
      <VacancyReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        lang={lang}
        vacancy={vacancy}
        userEmail={userProfile.email}
        userId={userProfile.id}
      />
    </div>
  );
};
