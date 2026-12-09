import React, { useEffect, useState } from 'react';
import { Check, X, Minus } from 'lucide-react';
import type { Language, QuizAttempt } from '../../types';
import { num, L } from '../../utils/ui';
import { Character, type CharacterPose } from '../characters/Character';

/**
 * Hand-made looking pieces for the Dashboard: a pencil-style ring, a right/wrong/skipped strip,
 * a "this week" row of day dots and a coach who says the result in one plain sentence.
 * Everything is meant to be read at a glance by someone who does not like numbers.
 */

export const toneOf = (pct: number) => (pct >= 70 ? 'good' : pct >= 40 ? 'ok' : 'low');
const TONE = {
  good: { stroke: '#12a150', text: 'text-emerald-700 dark:text-emerald-400' },
  ok: { stroke: '#e8920c', text: 'text-amber-700 dark:text-amber-400' },
  low: { stroke: '#e0453a', text: 'text-rose-700 dark:text-rose-400' },
} as const;

/** Ring drawn like a pencil circle: dotted track, thick arc and a faint second line. */
export const SketchRing: React.FC<{
  value: number; // 0..100
  size?: number;
  color?: string;
  children?: React.ReactNode;
  label?: string;
}> = ({ value, size = 132, color, children, label }) => {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(Math.max(0, Math.min(100, value))));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const stroke = color || TONE[toneOf(value)].stroke;
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="0.1 5.2" strokeLinecap="round" className="text-slate-300 dark:text-slate-600" />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={stroke} strokeWidth="8.5" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} className="rc-ring-arc"
        />
        <circle
          cx="50.8" cy="49.4" r={r + 0.6} fill="none" stroke={stroke} strokeOpacity=".35" strokeWidth="1.4" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} className="rc-ring-arc"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
};

/** One bar: green right, red wrong, grey skipped — with big icons and counts under it. */
export const AnswerStrip: React.FC<{ correct: number; wrong: number; skipped: number; lang: Language; compact?: boolean }> = ({
  correct, wrong, skipped, lang, compact,
}) => {
  const tr = L(lang);
  const total = correct + wrong + skipped || 1;
  const parts = [
    { n: correct, color: '#12a150', bg: 'bg-emerald-50 dark:bg-emerald-950/40', fg: 'text-emerald-700 dark:text-emerald-400', Icon: Check, label: tr('Right', 'सही') },
    { n: wrong, color: '#e0453a', bg: 'bg-rose-50 dark:bg-rose-950/40', fg: 'text-rose-700 dark:text-rose-400', Icon: X, label: tr('Wrong', 'गलत') },
    { n: skipped, color: '#b8c0cc', bg: 'bg-slate-100 dark:bg-slate-800', fg: 'text-slate-500 dark:text-slate-400', Icon: Minus, label: tr('Left', 'छोडेको') },
  ];
  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex h-4 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 ring-2 ring-white dark:ring-slate-900">
        {parts.map((p) => p.n > 0 && (
          <div key={p.label} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} className="h-full first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {parts.map(({ n, bg, fg, Icon, label }) => (
          <div key={label} className={`rounded-2xl ${bg} ${compact ? 'py-2' : 'py-3'} flex flex-col items-center`}>
            <span className={`inline-flex items-center gap-1.5 ${fg}`}>
              <Icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={3} />
              <span className={`font-display font-bold ${compact ? 'text-lg' : 'text-2xl'} leading-none`}>{num(n, lang)}</span>
            </span>
            <span className="text-xs mt-1 text-slate-600 dark:text-slate-300">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const DAY_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NP = ['आ', 'सो', 'मं', 'बु', 'बि', 'शु', 'श'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Last 7 days as circles: filled with a tick on days the learner practised. */
export const WeekDots: React.FC<{ attempts: QuizAttempt[]; lang: Language }> = ({ attempts, lang }) => {
  const done = new Set(attempts.map((a) => { const d = new Date(a.attemptedAt); return Number.isNaN(d.getTime()) ? '' : dayKey(d); }));
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
  return (
    <div className="flex justify-between gap-1 w-full">
      {days.map((d, i) => {
        const on = done.has(dayKey(d));
        const today = i === 6;
        return (
          <div key={i} className="flex flex-col items-center gap-1">
            <span
              className={`w-8 h-8 rounded-full grid place-items-center transition ${on ? 'bg-[#f97316] text-white shadow-[0_2px_0_#c2410c]' : today ? 'border-2 border-dashed border-[#fb923c]' : 'bg-white/70 dark:bg-white/10'}`}
            >
              {on && <Check className="w-4 h-4" strokeWidth={3.5} />}
            </span>
            <span className={`text-[11px] ${today ? 'font-bold text-[#c2410c] dark:text-[#fdba74]' : 'text-slate-500 dark:text-slate-400'}`}>
              {(lang === 'np' ? DAY_NP : DAY_EN)[d.getDay()]}
            </span>
          </div>
        );
      })}
    </div>
  );
};

/** The character says the result in one plain sentence. */
export const Coach: React.FC<{ pose: CharacterPose; text: string; hint?: string; action?: React.ReactNode }> = ({ pose, text, hint, action }) => (
  <div className="flex items-end gap-3 sm:gap-5 rc-pop">
    <div className="shrink-0 -mb-2 hidden min-[420px]:block">
      <Character pose={pose} size={112} />
    </div>
    <div className="flex flex-col gap-3 min-w-0 flex-1">
      <div className="rc-say">
        <p className="rc-hand text-[19px] sm:text-[21px] leading-snug">{text}</p>
        {hint && <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-300">{hint}</p>}
      </div>
      {action}
    </div>
  </div>
);

/** Teacher-style stamp with the score. */
export const ScoreStamp: React.FC<{ pct: number; lang: Language }> = ({ pct, lang }) => (
  <span className={`rc-stamp ${TONE[toneOf(pct)].text}`}>{num(pct, lang)}%</span>
);

/** Plain-language message and pose for an accuracy value. */
export function coachLine(lang: Language, correct: number, answered: number, weak?: string) {
  const tr = L(lang);
  if (answered === 0)
    return {
      pose: 'wave' as CharacterPose,
      text: tr('Take your first test! I will keep your score here.', 'पहिलो परीक्षा दिनुहोस्! तपाईंको अंक म यहाँ राख्छु।'),
    };
  const acc = Math.round((correct / answered) * 100);
  // Keep the bubble short: cut long topic names at a word boundary.
  if (weak && weak.length > 28) weak = weak.slice(0, 28).replace(/[\s,:;(]+\S*$/, '') + '…';
  const of = tr(`${correct} out of ${answered} right`, `${num(answered, lang)} मध्ये ${num(correct, lang)} सही`);
  if (acc >= 70) return { pose: 'cheer' as CharacterPose, text: tr(`Very good! ${of}.`, `धेरै राम्रो! ${of}।`) };
  if (acc >= 40)
    return {
      pose: 'think' as CharacterPose,
      text: weak ? tr(`Good. ${of}. Practise ${weak} a bit more.`, `ठीक छ। ${of}। ${weak} अलि बढी अभ्यास गर्नुहोस्।`) : tr(`Good. ${of}. Keep going!`, `ठीक छ। ${of}। जारी राख्नुहोस्!`),
    };
  return {
    pose: 'read' as CharacterPose,
    text: weak ? tr(`${of}. Don't worry, practise ${weak} again.`, `${of}। चिन्ता नगर्नुहोस्, ${weak} फेरि अभ्यास गर्नुहोस्।`) : tr(`${of}. Don't worry, practise again.`, `${of}। चिन्ता नगर्नुहोस्, फेरि अभ्यास गर्नुहोस्।`),
  };
}
