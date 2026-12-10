// Pure quiz-progress maths (no Firestore), so pages can use it without loading the Firestore SDK.
import type { QuizAttempt, TopicAccuracyStat, UserPreparationSummary } from '../types';


/**
 * Calculates preparation metrics: streak, accuracy, weak topics, and strong topics
 */
export function calculateUserPreparationSummary(attempts: QuizAttempt[]): UserPreparationSummary {
  if (!attempts || attempts.length === 0) {
    return {
      totalAttempts: 0,
      totalQuestionsAnswered: 0,
      totalCorrect: 0,
      overallAccuracy: 0,
      streakDays: 0,
      weakTopics: [],
      strongTopics: []
    };
  }

  let totalQuestions = 0;
  let totalCorrect = 0;
  const topicStats: Record<string, { total: number; correct: number; missed: number }> = {};

  // Sort chronological for streak calculation
  const sorted = [...attempts].sort(
    (a, b) => new Date(a.attemptedAt).getTime() - new Date(b.attemptedAt).getTime()
  );

  sorted.forEach((att) => {
    // Accuracy = correct out of answered (skipped questions are not counted against it).
    const answered = att.correctCount !== undefined && att.incorrectCount !== undefined
      ? att.correctCount + att.incorrectCount
      : att.totalQuestions || 0;
    totalQuestions += answered;
    totalCorrect += att.correctCount ?? Math.round((att.score || 0));

    if (att.topicBreakdown) {
      if (Array.isArray(att.topicBreakdown)) {
        att.topicBreakdown.forEach((stat: any) => {
          const topic = stat.topic || 'General';
          if (!topicStats[topic]) {
            topicStats[topic] = { total: 0, correct: 0, missed: 0 };
          }
          const tot = stat.totalQuestions || stat.total || 0;
          const cor = stat.correct || 0;
          topicStats[topic].total += tot;
          topicStats[topic].correct += cor;
          topicStats[topic].missed += tot - cor;
        });
      } else {
        Object.entries(att.topicBreakdown).forEach(([topic, stat]: [string, any]) => {
          if (!topicStats[topic]) {
            topicStats[topic] = { total: 0, correct: 0, missed: 0 };
          }
          const tot = stat?.total || stat?.totalQuestions || 0;
          const cor = stat?.correct || 0;
          topicStats[topic].total += tot;
          topicStats[topic].correct += cor;
          topicStats[topic].missed += tot - cor;
        });
      }
    }
  });

  const overallAccuracy = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  // Streak Calculation: unique consecutive days
  const dateSet = new Set<string>();
  attempts.forEach((a) => {
    if (a.attemptedAt) {
      const dateStr = a.attemptedAt.split('T')[0];
      dateSet.add(dateStr);
    }
  });

  const sortedDates = Array.from(dateSet).sort().reverse();
  let streak = 0;
  if (sortedDates.length > 0) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const latestDate = new Date(sortedDates[0]);
    latestDate.setHours(0, 0, 0, 0);

    // Active streak if practiced today or yesterday
    if (latestDate.getTime() === today.getTime() || latestDate.getTime() === yesterday.getTime()) {
      streak = 1;
      let checkDate = new Date(latestDate);

      for (let i = 1; i < sortedDates.length; i++) {
        const prevDayExpected = new Date(checkDate);
        prevDayExpected.setDate(prevDayExpected.getDate() - 1);
        const actualPrevDay = new Date(sortedDates[i]);
        actualPrevDay.setHours(0, 0, 0, 0);

        if (actualPrevDay.getTime() === prevDayExpected.getTime()) {
          streak++;
          checkDate = prevDayExpected;
        } else {
          break;
        }
      }
    }
  }

  // Topic classification
  const topicList: TopicAccuracyStat[] = Object.entries(topicStats).map(([topic, stat]) => {
    const acc = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
    return {
      topic,
      totalAnswered: stat.total,
      correct: stat.correct,
      accuracy: acc,
      missedCount: stat.missed
    };
  });

  const weakTopics = topicList
    .filter((t) => t.totalAnswered >= 2 && t.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy);

  const strongTopics = topicList
    .filter((t) => t.accuracy >= 75)
    .sort((a, b) => b.accuracy - a.accuracy);

  const lastPracticeDate = sortedDates[0];

  return {
    totalAttempts: attempts.length,
    totalQuestionsAnswered: totalQuestions,
    totalCorrect,
    overallAccuracy,
    streakDays: streak,
    lastPracticeDate,
    weakTopics,
    strongTopics
  };
}
