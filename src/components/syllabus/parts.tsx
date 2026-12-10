import React, { useEffect, useState } from 'react';
import { PenLine, MessagesSquare, Monitor, Footprints, Stethoscope, FileText, Flag } from 'lucide-react';
import type { Language, SyllabusPost, SyllabusExamStage } from '../../types';
import { num, L } from '../../utils/ui';

/** Pastel tint + a darker partner for bars, per paper / exam. */
export const TINTS = [
  { bg: '#cfe4ff', ink: '#3b7fd0' },
  { bg: '#c9f3e1', ink: '#17985d' },
  { bg: '#ffe0c7', ink: '#e06b1f' },
  { bg: '#ffd6e3', ink: '#d0457a' },
  { bg: '#e3f7c4', ink: '#5d9a12' },
  { bg: '#e6dcff', ink: '#7a5bd6' },
];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/** "2 hr 30 min" / "२ घण्टा ३० मिनेट" */
export function durationText(m: number, lang: Language) {
  const tr = L(lang);
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  const hs = h ? tr(`${h} hr`, `${num(h, lang)} घण्टा`) : '';
  const ms = r ? tr(`${r} min`, `${num(r, lang)} मिनेट`) : '';
  return [hs, ms].filter(Boolean).join(' ') || tr('0 min', '० मिनेट');
}

/** Totals shown on the exam card and hero. */
export function examFacts(p: SyllabusPost) {
  const papers = p.papers || [];
  return {
    papers: papers.length,
    marks: papers.reduce((n, x) => n + (Number(x.fullMarks) || 0), 0),
    minutes: papers.reduce((n, x) => n + (Number(x.timeDurationMinutes) || 0), 0),
    units: papers.reduce((n, x) => n + (x.chapters?.length || 0), 0),
    topics: papers.reduce((n, x) => n + x.chapters.reduce((m, c) => m + (c.topics?.length || 0), 0), 0),
  };
}

/** Icon + big number + one word. */
export const FactChip: React.FC<{ icon: React.ReactNode; value: React.ReactNode; label: string; tint?: string; title?: string }> = ({
  icon, value, label, tint = '#e3eef9', title,
}) => (
  <span className="sy-chip" title={title}>
    <i style={{ background: tint }} aria-hidden="true">{icon}</i>
    <b>{value}</b>
    <span>{label}</span>
  </span>
);

/** A bar that grows in on mount. value 0..100 */
export const GrowBar: React.FC<{ value: number; color: string; className?: string; label?: string }> = ({ value, color, className = '', label }) => {
  const [w, setW] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(Math.max(0, Math.min(100, value))));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <div className={`sy-bar ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span style={{ width: `${w}%`, background: color }} />
    </div>
  );
};

const stageIcon = (s: SyllabusExamStage) => {
  const n = `${s.name} ${s.note || ''}`.toLowerCase();
  if (/interview/.test(n)) return <MessagesSquare className="w-5 h-5" />;
  if (/physical|fitness|running|race/.test(n)) return <Footprints className="w-5 h-5" />;
  if (/medical|health check/.test(n)) return <Stethoscope className="w-5 h-5" />;
  if (/computer|practical|typing/.test(n)) return <Monitor className="w-5 h-5" />;
  if (/written|paper|exam|test/.test(n)) return <PenLine className="w-5 h-5" />;
  return <FileText className="w-5 h-5" />;
};

/** Split "Stage I: Preliminary written exam (…)" into a short head and the rest. */
const splitStage = (t: string) => {
  const i = t.indexOf(':');
  return i > 0 && i < 40 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [t, ''];
};

/** The exam's stages as stops on a dashed road (vertical on phones, across on wide screens). */
export const StagePath: React.FC<{ stages: SyllabusExamStage[]; lang: Language }> = ({ stages, lang }) => {
  const tr = L(lang);
  const np = lang === 'np';
  return (
    <ol className="sy-path" aria-label={tr('Exam stages', 'परीक्षाका चरण')}>
      {stages.map((st, i) => {
        const [head, rest] = splitStage(np ? st.nameNp || st.name : st.name);
        const tint = TINTS[i % TINTS.length];
        const last = i === stages.length - 1;
        return (
          <li key={i} className="sy-stop">
            <span className="sy-stop-dot" style={{ background: tint.bg }} aria-hidden="true">
              {stageIcon(st)}
            </span>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide" style={{ color: tint.ink }}>
                {tr(`Step ${i + 1}`, `चरण ${num(i + 1, lang)}`)}
                {last && <Flag className="w-3.5 h-3.5" aria-hidden="true" />}
              </span>
              <span className="font-display font-semibold text-[15.5px] leading-snug text-ink dark:text-white break-words">{head}</span>
              {rest && <span className="text-[13px] leading-snug text-slate-600 dark:text-slate-300 break-words">{rest}</span>}
              {st.fullMarks ? (
                <span className="self-start min-[720px]:self-center mt-1 inline-flex items-baseline gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-slate-700">
                  <b className="font-display text-[15px] text-ink dark:text-white">{num(st.fullMarks, lang)}</b>
                  <span className="text-[12px] text-slate-600 dark:text-slate-300">{tr('marks', 'अंक')}</span>
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
