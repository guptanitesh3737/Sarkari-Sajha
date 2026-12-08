import React from 'react';

/**
 * Reusable accessible loading skeletons. Shapes mirror the real UI so the
 * page doesn't jump when content arrives.
 */

const BAR = 'bg-slate-200 dark:bg-slate-800 rounded';
const BAR_SOFT = 'bg-slate-100 dark:bg-slate-800/60 rounded';

/** One compact vacancy card placeholder (matches vacancy/VacancyCard). */
const CompactCardSkeleton: React.FC = () => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-2.5 dark:border-slate-800 dark:bg-slate-900">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <div className={`${BAR} h-4 w-4/5`} />
        <div className={`${BAR_SOFT} h-3 w-1/2`} />
      </div>
      <div className={`${BAR_SOFT} h-5 w-16 rounded-full`} />
    </div>
    <div className={`${BAR_SOFT} h-3 w-3/4`} />
    <div className="flex items-center justify-between pt-0.5">
      <div className={`${BAR_SOFT} h-3 w-20`} />
      <div className="flex gap-1.5">
        <div className={`${BAR_SOFT} h-8 w-16 rounded-lg`} />
        <div className={`${BAR} h-8 w-16 rounded-lg`} />
      </div>
    </div>
  </div>
);

export const VacancyCardSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <div
      role="status"
      aria-label="Loading government vacancies..."
      className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse"
    >
      <span className="sr-only">Loading vacancy notices...</span>
      {Array.from({ length: count }).map((_, i) => (
        <CompactCardSkeleton key={i} />
      ))}
    </div>
  );
};

/**
 * Generic route-level fallback: page header, a few text lines, then cards.
 * Used for Suspense fallbacks across pages.
 */
export const PageSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="w-full pt-8 pb-6 flex flex-col gap-6 animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-3">
        <div className={`${BAR} h-8 w-2/3 max-w-md rounded-lg`} />
        <div className={`${BAR_SOFT} h-3.5 w-full max-w-xl`} />
        <div className={`${BAR_SOFT} h-3.5 w-5/6 max-w-lg`} />
        <div className={`${BAR_SOFT} h-3.5 w-1/2 max-w-sm`} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <CompactCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
};

export const VacancyDetailSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-label="Loading vacancy details..."
      className="max-w-5xl mx-auto py-6 space-y-5 animate-pulse"
    >
      <span className="sr-only">Loading detailed vacancy notice...</span>
      <div className={`${BAR} h-8 w-28 rounded-lg`} />
      <div className="space-y-2.5">
        <div className={`${BAR_SOFT} h-5 w-40 rounded-full`} />
        <div className={`${BAR} h-7 w-3/4 rounded-lg`} />
        <div className={`${BAR_SOFT} h-4 w-1/2`} />
      </div>
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex-1 rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${BAR_SOFT} h-14 rounded-lg`} />
            ))}
          </div>
          <div className={`${BAR_SOFT} h-28 rounded-lg`} />
        </div>
        <div className="lg:w-80 rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className={`${BAR_SOFT} h-10 rounded-lg`} />
          <div className={`${BAR} h-11 rounded-full`} />
          <div className={`${BAR_SOFT} h-11 rounded-full`} />
        </div>
      </div>
    </div>
  );
};

export const QuizCardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div
      role="status"
      aria-label="Loading quizzes..."
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse"
    >
      <span className="sr-only">Loading quiz sets...</span>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex justify-between">
            <div className={`${BAR} h-4 w-20`} />
            <div className={`${BAR_SOFT} h-4 w-12`} />
          </div>
          <div className={`${BAR} h-5 w-4/5`} />
          <div className={`${BAR_SOFT} h-10 rounded-lg`} />
          <div className={`${BAR} h-9 rounded-lg`} />
        </div>
      ))}
    </div>
  );
};

/** Section-level fallback. Kept for existing callers; now a skeleton rather than a spinner. */
export const TabLoadingFallback: React.FC<{ label?: string }> = ({ label = 'Loading section...' }) => {
  return <PageSkeleton label={label} />;
};
