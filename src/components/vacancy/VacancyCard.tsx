import React from 'react';
import { Bookmark, ShieldCheck, GraduationCap, Users, Banknote, Layers, MapPin, ArrowRight } from 'lucide-react';
import type { Language, Vacancy } from '../../types';
import { L, num } from '../../utils/ui';
import { getVacancyStatus } from './status';
import { ROLE_TINT, vacancyRole } from './role';
import { Chip, DaysBadge, TONE_COLOR, dayTone, deadlineLine, levelShort, postsOf, qualShort, salaryShort } from '../vacancies/parts';
import '../characters/characters.css';

interface VacancyCardProps {
  vacancy: Vacancy;
  lang: Language;
  isBookmarked: boolean;
  onSelect: (vacancy: Vacancy) => void;
  onBookmark: (vacancy: Vacancy) => void;
  /** Match % to show; omit for guests. */
  match?: number | null;
  categoryLabel?: string;
}

/**
 * Picture-first vacancy card: who the job is for (role drawing), how many days are left
 * (calendar page in traffic-light colour), and four icon chips — who can apply, seats, pay/level, place.
 */
export const VacancyCard: React.FC<VacancyCardProps> = ({ vacancy, lang, isBookmarked, onSelect, onBookmark, match, categoryLabel }) => {
  const tr = L(lang);
  const np = lang === 'np';
  const s = getVacancyStatus(vacancy);
  const tone = dayTone(s);
  const closed = s.state === 'closed';
  const posts = postsOf(vacancy);
  const role = vacancyRole(vacancy);
  const level = levelShort(vacancy.job_level || vacancy.level, lang);
  const pay = salaryShort(vacancy.salary, lang);
  const qual = vacancy.qualification || vacancy.qualifications?.minLevel || vacancy.minQualification;
  const place = vacancy.province === 'All Nepal' ? tr('All Nepal', 'सबै नेपाल') : vacancy.province || vacancy.district;

  return (
    <article
      onClick={() => onSelect(vacancy)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onSelect(vacancy);
      }}
      tabIndex={0}
      className={`vc-card group ${closed ? 'closed' : ''}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={`shrink-0 w-16 h-16 rounded-[20px] overflow-hidden flex items-end justify-center ${closed ? 'opacity-70 grayscale-[40%]' : ''}`}
          style={{ background: ROLE_TINT[role] }}
          aria-hidden
        >
          <img src={`/illustrations/roles/${role}.svg`} alt="" loading="lazy" decoding="async" width={68} height={68} className="w-[68px] h-[68px] translate-y-[3px] ss-hover-bob" />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3
            className={`font-display text-[16.5px] font-semibold leading-snug line-clamp-2 [text-wrap:pretty] ${
              closed ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            <a
              href={`/vacancies/${encodeURIComponent(vacancy.slug || vacancy.id)}`}
              onClick={(event) => {
                // Plain clicks bubble to the existing card handler. Preserve open-in-new-tab.
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) event.stopPropagation();
                else event.preventDefault();
              }}
            >
              {np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}
            </a>
          </h3>
          <p className="mt-1 flex items-center gap-1 min-w-0 text-[13px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label={tr('Verified', 'प्रमाणित')} />
            <span className="truncate">{vacancy.shortOrg || vacancy.organization || vacancy.org}</span>
          </p>
        </div>
        <DaysBadge status={s} lang={lang} className="-mt-1 -mr-1" />
      </div>

      <div className="flex flex-wrap gap-1.5 min-w-0">
        <Chip icon={GraduationCap} color="#2563a8" bg="#e3eef9" bgDark="#1b2840" title={tr('Who can apply', 'को दरखास्त दिन सक्छ')}>
          {qualShort(qual, lang)}
        </Chip>
        <Chip icon={Users} color="#12803f" bg="#dff1e1" bgDark="#1b3022" title={tr('Seats', 'पद संख्या')}>
          {num(posts, lang)} {posts === 1 ? tr('seat', 'पद') : tr('seats', 'पद')}
        </Chip>
        {pay ? (
          <Chip icon={Banknote} color="#c2410c" bg="#fbe5d8" bgDark="#3a2620" title={vacancy.salary}>
            {pay}
          </Chip>
        ) : level ? (
          <Chip icon={Layers} color="#be185d" bg="#ffe9f0" bgDark="#3a1f2a" title={vacancy.job_level || vacancy.level}>
            {level}
          </Chip>
        ) : null}
        {place && (
          <Chip icon={MapPin} color="#475467" bg="#eef2f6" bgDark="#1e293b">
            {place}
          </Chip>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 min-w-0 pt-2 border-t border-dashed border-slate-200 dark:border-slate-700">
        <div className="min-w-0 flex flex-col">
          <span
            className="rc-hand text-[15.5px] leading-tight line-clamp-2"
            style={{ color: tone === 'closed' ? undefined : TONE_COLOR[tone].fg }}
          >
            <span className={tone === 'closed' ? 'text-slate-500 dark:text-slate-400' : 'dark:brightness-150'}>{deadlineLine(s, lang)}</span>
          </span>
          <span className="flex items-center gap-1.5 min-w-0 text-[12px] text-slate-500 dark:text-slate-400">
            {categoryLabel && <span className="truncate">{categoryLabel}</span>}
            {typeof match === 'number' && (
              <span
                className={`shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold ${
                  match >= 80
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : match >= 50
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tr(`${match}% match`, `${num(match, lang)}% मिलान`)}
              </span>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBookmark(vacancy);
            }}
            aria-label={isBookmarked ? tr('Remove from saved', 'सुरक्षितबाट हटाउनुहोस्') : tr('Save vacancy', 'सुरक्षित गर्नुहोस्')}
            aria-pressed={isBookmarked}
            title={isBookmarked ? tr('Saved', 'सुरक्षित') : tr('Save', 'सेभ')}
            className={`w-11 h-11 inline-flex items-center justify-center rounded-full border-2 transition-colors ${
              isBookmarked
                ? 'border-[#f97316] bg-[#fff1e6] text-[#ea580c] dark:bg-[#3a2620]'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Bookmark className={`w-[18px] h-[18px] ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(vacancy);
            }}
            className="h-11 pl-4 pr-3 inline-flex items-center gap-1 rounded-full bg-ink text-white text-[14px] font-semibold transition-colors hover:bg-black dark:bg-white dark:text-ink"
          >
            <span className="hidden min-[400px]:inline">{tr('See details', 'विवरण')}</span>
            <span className="min-[400px]:hidden">{tr('Details', 'विवरण')}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
