import type { QuizAttempt } from '../types';

/** What a learner has done on one quiz set: shown as a tick, best score and a "Reattempt" button. */
export interface SetProgress {
  count: number;
  best: number; // best percentage
  last: QuizAttempt; // newest attempt
}

/** Groups attempts by quiz set (attempts may come in any order). */
export function progressBySet(attempts: QuizAttempt[] = []): Map<string, SetProgress> {
  const map = new Map<string, SetProgress>();
  for (const a of attempts) {
    if (!a?.quizSetId) continue;
    const p = map.get(a.quizSetId);
    if (!p) {
      map.set(a.quizSetId, { count: 1, best: a.percentage ?? 0, last: a });
      continue;
    }
    p.count += 1;
    p.best = Math.max(p.best, a.percentage ?? 0);
    if (String(a.attemptedAt) > String(p.last.attemptedAt)) p.last = a;
  }
  return map;
}

/** Attempt accuracy: correct out of answered (falls back to the stored value). */
export const accuracyOf = (a: QuizAttempt) => {
  const c = a.correctCount ?? 0, w = a.incorrectCount ?? 0;
  return c + w > 0 ? Math.round((c / (c + w)) * 100) : a.accuracy ?? 0;
};

export const formatDuration = (s = 0) => {
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return m ? `${m}m ${r}s` : `${r}s`;
};

export const scoreTone = (pct: number) =>
  pct >= 70 ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300'
    : pct >= 40 ? 'text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300'
      : 'text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300';
