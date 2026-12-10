// Single source of truth for a vacancy's open / closing-soon / closed state.
// Everything (cards, counts, notes, detail page) derives state from the real
// deadline compared with today's date, never from the stored `status` field
// alone (seed/stale data may still say "published" after the deadline).
import type { Language, Vacancy } from '../../types';
import { daysLeft, num } from '../../utils/ui';

export type DeadlineState = 'open' | 'closing' | 'closed' | 'ongoing';

/** Days before the deadline at which a notice counts as "closing soon". */
export const CLOSING_SOON_DAYS = 7;

export interface VacancyDeadlineStatus {
  state: DeadlineState;
  /** Whole days left (negative when past, Infinity when no deadline). */
  days: number;
  deadline?: string;
  /** True for open, closing and ongoing notices. */
  isOpen: boolean;
}

type DeadlineSource = Pick<Vacancy, 'application_deadline' | 'deadline' | 'status'>;

export const vacancyDeadline = (v: Partial<DeadlineSource>) => v.application_deadline || v.deadline;

export const getVacancyStatus = (v: Partial<DeadlineSource>): VacancyDeadlineStatus => {
  const deadline = vacancyDeadline(v);
  const days = daysLeft(deadline);
  let state: DeadlineState;
  if (v.status === 'expired' || v.status === 'archived' || days < 0) state = 'closed';
  else if (!Number.isFinite(days)) state = 'ongoing';
  else if (days <= CLOSING_SOON_DAYS) state = 'closing';
  else state = 'open';
  return { state, days, deadline, isOpen: state !== 'closed' };
};

/** Short chip label: "Open", "Closes today", "Closing in 3 days", "Closed". */
export const statusLabel = (s: VacancyDeadlineStatus, lang: Language) => {
  const np = lang === 'np';
  switch (s.state) {
    case 'closed':
      return np ? 'बन्द' : 'Closed';
    case 'ongoing':
      return np ? 'खुला' : 'Open';
    case 'closing':
      if (s.days === 0) return np ? 'आज अन्तिम दिन' : 'Closes today';
      if (s.days === 1) return np ? 'भोलि बन्द' : 'Closes tomorrow';
      return np ? `${num(s.days, lang)} दिनमा बन्द` : `Closing in ${s.days} days`;
    default:
      return np ? 'खुला' : 'Open';
  }
};

/** Tailwind classes for the status chip (light + dark). */
export const statusChipClass = (state: DeadlineState) => {
  switch (state) {
    case 'closed':
      return 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
    case 'closing':
      return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30';
    default:
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30';
  }
};

/** Aggregate counts over a list, using the same rules as the cards. */
export const countByStatus = (list: Partial<DeadlineSource>[]) => {
  let open = 0;
  let closing = 0;
  let closed = 0;
  for (const v of list) {
    const s = getVacancyStatus(v);
    if (s.state === 'closed') closed++;
    else {
      open++;
      if (s.state === 'closing') closing++;
    }
  }
  return { open, closing, closed, total: list.length };
};
