import React from 'react';
import { Lock } from 'lucide-react';
import type { Language } from '../types';
import { L } from '../utils/ui';

/** Shown in place of members-only content (full syllabus, quizzes) to signed-out visitors. */
export function SignInGate({
  lang, onOpenAuth, title, titleNp, art, authChecked = true, primaryHeading = false,
}: {
  lang: Language;
  onOpenAuth?: () => void;
  title: string;
  titleNp: string;
  /** Exam character (e.g. /illustrations/exams/kharidar.svg) */
  art?: string;
  /** While Firebase is still restoring the session, show a quiet placeholder instead of the gate. */
  authChecked?: boolean;
  primaryHeading?: boolean;
}) {
  const Heading = primaryHeading ? 'h1' : 'h2';
  const tr = L(lang);
  if (!authChecked) return <div className="h-[340px] rounded-[28px] bg-white/60 dark:bg-slate-900/50 animate-pulse" />;
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-sky-100 via-white to-white dark:from-slate-800 dark:via-slate-900 dark:to-slate-900 border border-sky-100 dark:border-slate-800 px-6 py-9 sm:px-10 flex flex-col items-center text-center gap-3">
      {art ? (
        <img src={art} alt="" aria-hidden="true" decoding="async" width={150} height={150} className="ss-float w-[150px] h-[150px]" onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')} />
      ) : (
        <div className="w-14 h-14 rounded-2xl bg-sky-100 flex items-center justify-center text-sky-700"><Lock className="w-6 h-6" /></div>
      )}
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-sky-800 bg-sky-100 px-3 py-1 rounded-full">
        <Lock className="w-3.5 h-3.5" /> {tr('Members only · free', 'सदस्यका लागि · निःशुल्क')}
      </span>
      <Heading className="font-display text-[24px] sm:text-[28px] font-semibold text-ink dark:text-white leading-tight max-w-[32rem]">{tr(title, titleNp)}</Heading>
      <p className="text-[14.5px] text-ink-soft max-w-[30rem] leading-relaxed">
        {tr(
          'Create a free account or sign in to open the full syllabus, attempt mock tests and past questions, and track your progress.',
          'पूरा पाठ्यक्रम हेर्न, नमुना परीक्षा र विगतका प्रश्न अभ्यास गर्न तथा आफ्नो प्रगति हेर्न निःशुल्क खाता बनाउनुहोस् वा लगइन गर्नुहोस्।',
        )}
      </p>
      <div className="flex flex-wrap justify-center gap-2.5 mt-2">
        <button onClick={onOpenAuth} className="h-11 px-6 rounded-full bg-ink text-white text-sm font-semibold hover:bg-slate-800 transition">
          {tr('Sign up free', 'निःशुल्क दर्ता')}
        </button>
        <button onClick={onOpenAuth} className="h-11 px-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-ink dark:text-white text-sm font-semibold hover:bg-sky-50 transition">
          {tr('Sign in', 'लगइन')}
        </button>
      </div>
    </section>
  );
}
