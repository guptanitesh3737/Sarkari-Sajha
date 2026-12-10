import type { QuizSet } from '../types';

let pending: Promise<QuizSet[]> | null = null;

/**
 * The quiz catalogue (/api/quizzes, a large response) fetched once per page load and shared by
 * the quiz page, dashboard and syllabus page. `force` refetches (e.g. after an admin change).
 */
export function loadQuizSets(force = false): Promise<QuizSet[]> {
  if (!pending || force) {
    const p: Promise<QuizSet[]> = fetch('/api/quizzes', force ? { cache: 'no-store' } : undefined)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (!Array.isArray(d)) throw new Error('Unexpected response'); // e.g. the offline stub
        return d as QuizSet[];
      })
      .catch(() => {
        if (pending === p) pending = null; // let the next caller retry
        return [];
      });
    pending = p;
  }
  return pending;
}
