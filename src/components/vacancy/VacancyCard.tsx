import React from 'react';
import { Bookmark, ShieldCheck } from 'lucide-react';
import type { Language, Vacancy } from '../../types';
import { L, fmtDate, num } from '../../utils/ui';
import { getVacancyStatus, statusChipClass, statusLabel } from './status';
import { ROLE_TINT, vacancyRole } from './role';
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

/** Compact, calm vacancy card (~150px): title, org, one line of facts, status, actions. */
export const VacancyCard: React.FC<VacancyCardProps> = ({
  vacancy,
  lang,
  isBookmarked,
  onSelect,
  onBookmark,
  match,
  categoryLabel
}) => {
  const tr = L(lang);
  const np = lang === 'np';
  const s = getVacancyStatus(vacancy);
  const posts = vacancy.number_of_posts || vacancy.posts || 1;
  const level = vacancy.job_level || vacancy.level;
  const closed = s.state === 'closed';
  const role = vacancyRole(vacancy);
  const deadlineText = s.deadline
    ? `${closed ? tr('Closed', 'बन्द') : tr('Closes', 'अन्तिम')} ${num(fmtDate(s.deadline), lang)}`
    : tr('No fixed deadline', 'म्याद तोकिएको छैन');

  return (
    <article
      onClick={() => onSelect(vacancy)}
      className="group cursor-pointer min-w-0 flex flex-col gap-2.5 rounded-[22px] bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-16px_rgb(78_25_98_/_0.28)] dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-3 min-w-0">
        <div
          className={`shrink-0 w-14 h-14 rounded-[18px] overflow-hidden flex items-end justify-center ${closed ? 'opacity-70 grayscale-[35%]' : ''}`}
          style={{ background: ROLE_TINT[role] }}
          aria-hidden
        >
          <img src={`/illustrations/roles/${role}.svg`} alt="" loading="lazy" className="w-[60px] h-[60px] translate-y-[3px] ss-hover-bob" />
        </div>
        <div className="min-w-0 flex-1">
          <h3
            className={`text-[15px] font-semibold leading-snug line-clamp-2 [text-wrap:pretty] ${
              closed ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {np && vacancy.titleNp ? vacancy.titleNp : vacancy.title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 min-w-0 text-[13px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label={tr('Verified', 'प्रमाणित')} />
            <span className="truncate">{vacancy.shortOrg || vacancy.organization || vacancy.org}</span>
          </p>
        </div>
        <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium ${statusChipClass(s.state)}`}>
          {statusLabel(s, lang)}
        </span>
      </div>

      <p className="flex items-center gap-1.5 min-w-0 text-[12.5px] text-slate-600 dark:text-slate-400">
        <span className="shrink-0 whitespace-nowrap">
          {num(posts, lang)} {posts === 1 ? tr('post', 'पद') : tr('posts', 'पद')}
        </span>
        {level && (
          <>
            <span aria-hidden className="text-slate-300 dark:text-slate-600">·</span>
            <span className="truncate">{level}</span>
          </>
        )}
        <span aria-hidden className="text-slate-300 dark:text-slate-600">·</span>
        <span className="shrink-0 whitespace-nowrap">{deadlineText}</span>
      </p>

      <div className="flex items-center justify-between gap-2 min-w-0 pt-0.5">
        <div className="flex items-center gap-2 min-w-0 text-[12px] text-slate-500 dark:text-slate-400">
          {categoryLabel && <span className="truncate">{categoryLabel}</span>}
          {typeof match === 'number' && (
            <span
              className={`shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium ${
                match >= 80
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {tr(`${match}% match`, `${num(match, lang)}% मिलान`)}
            </span>
          )}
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
            className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border text-[12.5px] transition-colors ${
              isBookmarked
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            {isBookmarked ? tr('Saved', 'सुरक्षित') : tr('Save', 'सेभ')}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(vacancy);
            }}
            className="h-8 px-3 inline-flex items-center rounded-lg bg-slate-900 text-white text-[12.5px] font-medium transition-colors hover:bg-black dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            {tr('Details', 'विवरण')}
          </button>
        </div>
      </div>
    </article>
  );
};
