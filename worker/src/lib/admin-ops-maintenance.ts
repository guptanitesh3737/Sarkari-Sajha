// Bounded scans for the maintenance routes (CPU-limit friendly: every collection is capped).

export const BACKUP_COLLECTIONS: [string, string][] = [
  ['vacancies', 'vacancies'],
  ['quizCategories', 'quiz_categories'],
  ['examProfiles', 'exam_profiles'],
  ['questionSources', 'question_sources'],
  ['quizSets', 'quiz_sets'],
  ['quizQuestions', 'quiz_questions'],
  ['syllabusPosts', 'syllabus_posts'],
  ['adminAlerts', 'admin_alerts'],
  ['teamMembers', 'admin_team'],
  ['announcements', 'announcements'],
];
export const BACKUP_LIMIT = 500;
