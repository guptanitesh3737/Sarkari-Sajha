import React from 'react';
import type { Language, Vacancy } from '../../types';
import { L, fmtDate, num } from '../../utils/ui';
import type { VacancyDeadlineStatus } from '../vacancy/status';
import '../../styles/vacancies.css';

/**
 * Small picture pieces shared by the vacancy card, detail page and modal:
 * a calendar-page "days left" badge in traffic-light colours, icon chips and
 * plain-word labels for qualification, level and salary.
 */

export type DayTone = 'good' | 'ok' | 'low' | 'closed';

/** Green: plenty of time. Amber: this week. Red: 3 days or less. Grey: closed. */
export const dayTone = (s: VacancyDeadlineStatus): DayTone => {
  if (s.state === 'closed') return 'closed';
  if (!Number.isFinite(s.days)) return 'good';
  if (s.days <= 3) return 'low';
  if (s.days <= 7) return 'ok';
  return 'good';
};

export const TONE_COLOR: Record<DayTone, { bar: string; fg: string; fgDark: string; soft: string; softDark: string }> = {
  good: { bar: '#12a150', fg: '#0a7a3b', fgDark: '#6ee7a0', soft: '#dff1e1', softDark: '#1b3022' },
  ok: { bar: '#e8920c', fg: '#b45309', fgDark: '#fcd34d', soft: '#fdf0d5', softDark: '#3a2c12' },
  low: { bar: '#e0453a', fg: '#c0262d', fgDark: '#fda4a4', soft: '#fde3e1', softDark: '#3a1d1d' },
  closed: { bar: '#98a2b3', fg: '#667085', fgDark: '#94a3b8', soft: '#eef2f6', softDark: '#1e293b' }
};

const MON_NP = ['जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन', 'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर'];

/** "4 Sep" in English, "४ सेप्टेम्बर" in Nepali. */
export const dayMonth = (d: string | undefined, lang: Language) => {
  if (lang !== 'np' || !d) return fmtDate(d);
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? d : `${num(x.getDate(), lang)} ${MON_NP[x.getMonth()]}`;
};

/** One short sentence for the deadline: "Closes in 3 days", "Last day today", "Closed on 4 Sep". */
export const deadlineLine = (s: VacancyDeadlineStatus, lang: Language) => {
  const tr = L(lang);
  if (s.state === 'closed') return tr(`Closed on ${fmtDate(s.deadline)}`, `${dayMonth(s.deadline, lang)} मा बन्द भयो`);
  if (!Number.isFinite(s.days)) return tr('Open until seats are filled', 'पद पूर्ति नभएसम्म खुला');
  if (s.days === 0) return tr('Today is the last day!', 'आज अन्तिम दिन!');
  if (s.days === 1) return tr('Closes tomorrow', 'भोलि बन्द हुन्छ');
  return tr(`Last date ${fmtDate(s.deadline)}`, `अन्तिम मिति ${dayMonth(s.deadline, lang)}`);
};

/** Calendar page with a big day count. */
export const DaysBadge: React.FC<{ status: VacancyDeadlineStatus; lang: Language; large?: boolean; className?: string }> = ({
  status,
  lang,
  large,
  className = ''
}) => {
  const tr = L(lang);
  const tone = dayTone(status);
  const c = TONE_COLOR[tone];
  const closed = tone === 'closed';
  const ongoing = !closed && !Number.isFinite(status.days);
  const big = closed ? '✕' : ongoing ? '∞' : num(status.days, lang);
  const label = closed
    ? tr('Closed', 'बन्द')
    : ongoing
      ? tr('No deadline', 'म्याद छैन')
      : status.days === 0
        ? tr('Last day', 'अन्तिम दिन')
        : status.days === 1
          ? tr('day left', 'दिन बाँकी')
          : tr('days left', 'दिन बाँकी');
  return (
    <div
      className={`vc-cal ${large ? 'lg' : ''} ${closed ? 'closed' : ''} ${className}`}
      style={{ ['--vc' as string]: c.bar, ['--vc-fg' as string]: c.fg, ['--vc-fg-dark' as string]: c.fgDark } as React.CSSProperties}
      role="img"
      aria-label={closed ? tr('Applications closed', 'दरखास्त बन्द') : `${ongoing ? '' : status.days} ${label}`}
    >
      <div className="vc-cal-top" />
      <div className="vc-cal-num">{status.days === 0 && !closed ? '!' : big}</div>
      <div className="vc-cal-lbl">{label}</div>
    </div>
  );
};

/** Pastel icon chip. */
export const Chip: React.FC<{ icon: React.ElementType; color: string; bg: string; bgDark?: string; children: React.ReactNode; title?: string }> = ({
  icon: Icon,
  color,
  bg,
  bgDark,
  children,
  title
}) => (
  <span className="vc-chip" title={title} style={{ ['--chip' as string]: bg, ['--chip-dark' as string]: bgDark } as React.CSSProperties}>
    <Icon style={{ color }} strokeWidth={2.2} />
    <span>{children}</span>
  </span>
);

/** Plain names for qualification levels. */
export const qualShort = (q: string | undefined, lang: Language) => {
  const tr = L(lang);
  switch (q) {
    case 'SEE/SLC':
      return tr('SEE pass', 'एसईई पास');
    case '+2 High School':
      return tr('+2 pass', '+२ पास');
    case 'Bachelor Degree':
      return tr("Bachelor's degree", 'स्नातक पास');
    case 'Master Degree':
      return tr("Master's degree", 'स्नातकोत्तर पास');
    case 'MPhil/PhD':
      return tr('MPhil / PhD', 'एमफिल / पीएचडी');
    default:
      return q && q !== 'undefined' ? q : tr('See notice', 'सूचना हेर्नुहोस्');
  }
};

/** "Non-Gazetted First Class (Level 5)" -> "Level 5"; "Officer Level 8 Scale" -> "Level 8". */
export const levelShort = (level: string | undefined, lang: Language) => {
  if (!level) return '';
  const tr = L(lang);
  const m = level.match(/level\s*(\d+)/i);
  if (m) return tr(`Level ${m[1]}`, `तह ${num(m[1], lang)}`);
  if (/officer|gazetted class iii|adhikrit/i.test(level) && !/non-?gazetted/i.test(level)) return tr('Officer', 'अधिकृत');
  if (/non-?gazetted/i.test(level)) return tr('Assistant', 'सहायक');
  if (/teacher/i.test(level)) return tr('Teacher', 'शिक्षक');
  return level.length > 22 ? level.slice(0, 20).replace(/[\s/(-]+\S*$/, '') + '…' : level;
};

/** Pulls a monthly amount out of a long salary line ("... (NPR 32,902 + allowances)" -> "Rs 32,902"). */
export const salaryShort = (salary: string | undefined, lang: Language) => {
  if (!salary) return '';
  const m = salary.match(/(?:NPR|Rs\.?|रु)\s*([\d,]{4,})/i);
  if (!m) return '';
  return L(lang)(`Rs ${m[1]}`, `रु ${num(m[1], lang)}`);
};

export const postsOf = (v: Vacancy) => v.number_of_posts || v.posts || 1;

/** Nepali names for vacancy categories. */
export const CAT_NP: Record<string, string> = {
  'Lok Sewa (PSC)': 'लोक सेवा',
  'Teacher Service (TSC)': 'शिक्षक सेवा',
  'Banking & Finance': 'बैंकिङ',
  'Security Forces': 'सुरक्षा निकाय',
  'Health Services': 'स्वास्थ्य सेवा',
  'Provincial Lok Sewa': 'प्रदेश लोक सेवा',
  'Local Level (Nagarpalika)': 'स्थानीय तह',
  'Public Corporation': 'संस्थान',
  'IT & Engineering': 'आईटी तथा इन्जिनियरिङ'
};
