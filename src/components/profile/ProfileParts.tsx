import React from 'react';
import { ChevronRight, Plus, FileText, Trophy, ArrowRight } from 'lucide-react';
import type { Language, QuizAttempt } from '../../types';
import { L, num } from '../../utils/ui';
import { SketchRing } from '../dashboard/ReportCard';

/** Exam choices shown as picture cards. `value` is what is saved to the profile (unchanged strings). */
export const EXAM_CHOICES: { value: string; art: string; en: string; np: string }[] = [
  { value: 'Lok Sewa (PSC) - Gazetted Section Officer (Adhikrit)', art: 'exams/section-officer', en: 'Section Officer', np: 'शाखा अधिकृत' },
  { value: 'Lok Sewa (PSC) - Nayab Subba (Non-Gazetted 1st)', art: 'exams/nayab-subba', en: 'Nayab Subba', np: 'नायब सुब्बा' },
  { value: 'Lok Sewa (PSC) - Kharidar (Non-Gazetted 2nd)', art: 'exams/kharidar', en: 'Kharidar', np: 'खरिदार' },
  { value: 'Banking - Officer / Assistant Level (NRB, RBB, NBL, ADBL)', art: 'exams/nrb-assistant', en: 'Bank jobs', np: 'बैंकको जागिर' },
  { value: 'Teacher Service Commission (TSC) - Secondary / Lower Secondary', art: 'exams/teaching-licence', en: 'Teacher (TSC)', np: 'शिक्षक (शिक्षक सेवा)' },
  { value: 'Nepal Police / Armed Police Force (APF) - Inspector / Sub-Inspector', art: 'exams/police-inspector', en: 'Police / APF', np: 'प्रहरी / सशस्त्र' },
  { value: 'Public Corporation / NEA / NTC / Civil Aviation (CAAN)', art: 'exams/sub-engineer-civil', en: 'NEA, NTC, CAAN', np: 'संस्थान (NEA, NTC)' },
  { value: 'Health Services / Staff Nurse / Medical Officer', art: 'exams/staff-nurse', en: 'Health / Nurse', np: 'स्वास्थ्य / नर्स' },
  { value: 'Other Federal / Provincial Public Service Exams', art: 'book', en: 'Other exams', np: 'अन्य परीक्षा' },
];

export const examChoice = (v?: string) => EXAM_CHOICES.find((e) => e.value === v);

/** Picture for an older/free-text exam value, guessed from its words. */
export const guessExamArt = (v?: string) => {
  const s = (v || '').toLowerCase();
  if (/bank|nrb|rbb|adbl/.test(s)) return 'exams/nrb-assistant';
  if (/teach|tsc|shikshak/.test(s)) return 'exams/teaching-licence';
  if (/police|apf|army|security/.test(s)) return 'exams/police-inspector';
  if (/health|nurse|medical/.test(s)) return 'exams/staff-nurse';
  if (/engineer|nea|ntc|caan/.test(s)) return 'exams/sub-engineer-civil';
  if (/kharidar/.test(s)) return 'exams/kharidar';
  if (/subba/.test(s)) return 'exams/nayab-subba';
  if (/lok sewa|psc|officer|adhikrit/.test(s)) return 'exams/section-officer';
  return 'book';
};

export const ExamArt: React.FC<{ art: string; className?: string }> = ({ art, className }) => (
  <img
    src={`/illustrations/${art}.svg`}
    alt=""
    loading="lazy"
    decoding="async"
    className={className}
    onError={(ev) => ((ev.currentTarget as HTMLImageElement).style.visibility = 'hidden')}
  />
);

/** One picture card: coloured icon badge + title, then its rows. */
export const PictureCard: React.FC<{
  tone: 'lav' | 'blue' | 'peach' | 'mint' | 'sky';
  icon: React.ReactNode;
  title: string;
  done: number;
  total: number;
  lang: Language;
  children: React.ReactNode;
  delay?: number;
}> = ({ tone, icon, title, done, total, lang, children, delay = 0 }) => (
  <section className={`pf-card ${tone} rc-pop`} style={{ animationDelay: `${delay}ms` }}>
    <header className="pf-card-head">
      <span className="pf-card-icon">{icon}</span>
      <h3>{title}</h3>
      <span className={`pf-count ${done === total ? 'full' : ''}`} aria-label={`${done}/${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < done ? 'on' : ''} />
        ))}
        <span className="sr-only">{num(done, lang)}/{num(total, lang)}</span>
      </span>
    </header>
    <div className="pf-rows">{children}</div>
  </section>
);

/** Big tap row: small icon, label over value; empty values show an "Add" pill. */
export const FieldRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  value?: string | number | null;
  addLabel: string;
  onClick: () => void;
}> = ({ icon, label, value, addLabel, onClick }) => {
  const has = value !== undefined && value !== null && String(value).trim() !== '';
  return (
    <button type="button" className="pf-row" onClick={onClick}>
      <span className="pf-row-icon">{icon}</span>
      <span className="pf-row-text">
        <span className="pf-row-label">{label}</span>
        {has && <span className="pf-row-value">{value}</span>}
      </span>
      {has ? (
        <ChevronRight className="pf-row-chev" />
      ) : (
        <span className="pf-add"><Plus strokeWidth={3} />{addLabel}</span>
      )}
    </button>
  );
};

/** Tests taken, right answers %, best marks — from attempts the app already loaded. */
export function progressStats(attempts: QuizAttempt[]) {
  let right = 0;
  let answered = 0;
  let accSum = 0;
  let accN = 0;
  let best = 0;
  for (const a of attempts) {
    const c = Number(a.correctCount ?? 0);
    const w = Number(a.incorrectCount ?? 0);
    if (c + w > 0) {
      right += c;
      answered += c + w;
    } else if (typeof a.accuracy === 'number') {
      accSum += a.accuracy;
      accN += 1;
    }
    best = Math.max(best, Number(a.percentage) || 0);
  }
  const acc = answered > 0 ? Math.round((right / answered) * 100) : accN > 0 ? Math.round(accSum / accN) : 0;
  return { tests: attempts.length, acc, best: Math.round(best) };
}

export const ProgressStrip: React.FC<{ attempts: QuizAttempt[]; lang: Language; onOpen?: () => void }> = ({ attempts, lang, onOpen }) => {
  const tr = L(lang);
  const s = progressStats(attempts);
  const none = s.tests === 0;
  const tiles = [
    {
      cls: 'blue', label: tr('Right answers', 'सही उत्तर'), big: none ? '—' : `${num(s.acc, lang)}%`,
      art: <SketchRing value={none ? 0 : s.acc} size={46} label={tr('Right answers', 'सही उत्तर')} />,
    },
    { cls: 'lav', label: tr('Tests taken', 'दिएका परीक्षा'), big: num(s.tests, lang), art: <FileText className="w-8 h-8 text-rose-500" strokeWidth={1.7} /> },
    { cls: 'peach', label: tr('Best marks', 'उत्कृष्ट अंक'), big: none ? '—' : `${num(s.best, lang)}%`, art: <Trophy className="w-8 h-8 text-[#ea580c]" strokeWidth={1.7} /> },
  ];
  return (
    <section className="pf-progress">
      <div className="pf-progress-head">
        <h3>{tr('My progress', 'मेरो प्रगति')}</h3>
        {onOpen && (
          <button type="button" onClick={onOpen} className="pf-link">
            {tr('See all', 'सबै हेर्नुहोस्')} <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className={`rc-tile ${t.cls} pf-mini`}>
            <div className="h-12 grid place-items-center">{t.art}</div>
            <span className="rc-big text-[24px]">{t.big}</span>
            <span className="text-[12px] leading-tight font-semibold text-slate-700 dark:text-slate-200">{t.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
