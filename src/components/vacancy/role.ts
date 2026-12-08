import type { Vacancy } from '../../types';

/** Character shown on a vacancy card, chosen from the post, organisation and category. */
export type VacancyRole = 'police' | 'army' | 'bank' | 'nurse' | 'teacher' | 'it' | 'engineer' | 'agri' | 'officer';

export const ROLE_TINT: Record<VacancyRole, string> = {
  police: '#E3EEF9',
  army: '#E4EEDA',
  bank: '#F1E6F6',
  nurse: '#DFF1EC',
  teacher: '#FBE5D8',
  it: '#EDE3F7',
  engineer: '#FBF0CF',
  agri: '#DFF1E1',
  officer: '#F7E9E1'
};

// Checked in order: the post title wins over the organisation, which wins over the category.
const RULES: [VacancyRole, RegExp][] = [
  ['police', /\b(police|inspector|asi|constable|prahari)\b|प्रहरी/i],
  ['army', /\b(army|armed police|apf|sainik|soldier|military)\b|सेना|सशस्त्र/i],
  ['nurse', /\b(nurs\w*|health|ha|anm|doctor|medical|pharmac\w*|lab tech\w*|hospital)\b|स्वास्थ्य|नर्स/i],
  ['teacher', /\b(teacher|shikshak|lecturer|professor|tsc)\b|शिक्षक/i],
  ['engineer', /\b(engineer\w*|overseer|sub-?engineer|surveyor|technician)\b|इन्जिनियर/i],
  ['it', /\b(it|computer|software|programmer|ict|data entry|network)\b|कम्प्युटर/i],
  ['agri', /\b(agri\w*|krishi|jta|veterinar\w*|livestock|forest\w*)\b|कृषि|पशु|वन/i],
  ['bank', /\b(bank\w*|finance|account\w*|chartered|audit\w*|rastra bank|nrb|treasury)\b|बैंक/i]
];

const CATEGORY: Record<string, VacancyRole> = {
  'Security Forces': 'police',
  'Health Services': 'nurse',
  'Teacher Service (TSC)': 'teacher',
  'IT & Engineering': 'it',
  'Banking & Finance': 'bank'
};

export function vacancyRole(v: Pick<Vacancy, 'title' | 'organization' | 'category'> & { org?: string; shortOrg?: string }): VacancyRole {
  const org = [v.organization, v.org, v.shortOrg].filter(Boolean).join(' ');
  for (const text of [v.title || '', org]) {
    for (const [role, re] of RULES) if (re.test(text)) return role;
  }
  return CATEGORY[v.category as string] || 'officer';
}
