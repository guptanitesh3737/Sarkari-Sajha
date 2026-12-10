import { useEffect, useMemo, useState } from 'react';
import { auth } from '../../lib/firebase';
import { loadQuizSets } from '../../lib/quizSets';
import { progressBySet, type SetProgress } from '../../utils/attempts';
import type { QuizAttempt } from '../../types';

/** The bits of a question-bank set the syllabus page needs. */
interface BankSet {
  id: string;
  kind?: string;
  examProfile?: string;
  paperId?: string;
  subjectName?: string;
  totalQuestions?: number;
}

export interface UnitPractice {
  /** Subject tests for this unit (ready to launch). */
  subjectSets: BankSet[];
  /** Best result across this unit's subject + topic tests, if the learner has tried any. */
  progress?: { best: number; count: number };
}

const key = (paperId: string, title: string) => `${paperId}::${title.trim().toLowerCase()}`;

/**
 * Links each syllabus unit to the question-bank tests made from it (same exam, paper and subject name)
 * and to the learner's own attempts on those tests. Nothing new is tracked here.
 */
export function usePractice(examSlug: string, enabled: boolean) {
  const [sets, setSets] = useState<BankSet[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);

  useEffect(() => {
    if (!enabled || !examSlug) return;
    let alive = true;
    // Shared with the quiz page / dashboard: one /api/quizzes download per page load.
    loadQuizSets()
      .then((d) => alive && setSets((d as BankSet[]).filter((s) => s.examProfile === examSlug)))
      .catch(() => {});
    const uid = auth.currentUser?.uid;
    if (uid) {
      import('../../lib/firestoreService')
        .then((m) => m.fetchUserQuizAttemptsFromFirestore(uid))
        .then((a) => alive && setAttempts(a || []))
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [examSlug, enabled]);

  return useMemo(() => {
    const prog = progressBySet(attempts);
    const byUnit = new Map<string, UnitPractice>();
    for (const s of sets) {
      if (!s.paperId || !s.subjectName || (s.kind !== 'subject' && s.kind !== 'topic')) continue;
      const k = key(s.paperId, s.subjectName);
      const u = byUnit.get(k) || { subjectSets: [] };
      if (s.kind === 'subject') u.subjectSets.push(s);
      const p: SetProgress | undefined = prog.get(s.id);
      if (p) u.progress = { best: Math.max(u.progress?.best ?? 0, p.best), count: (u.progress?.count ?? 0) + p.count };
      byUnit.set(k, u);
    }
    return {
      /** The exam has a question bank, so /quiz/<exam> is worth linking to. */
      hasBank: sets.length > 0,
      unit: (paperId: string, title: string) => byUnit.get(key(paperId, title)),
      /** Pick the first subject test not tried yet, else the first one. */
      nextSet: (u?: UnitPractice) => (u ? u.subjectSets.find((s) => !prog.has(s.id)) || u.subjectSets[0] : undefined),
    };
  }, [sets, attempts]);
}
