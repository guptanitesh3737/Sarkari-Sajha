import React from 'react';
import { Check } from 'lucide-react';
import type { Language } from '../../types';
import { num } from '../../utils/ui';
import '../../styles/quiz.css';

/** Timer colour: calm blue, amber in the last 30% (at most 10 min), red in the last 10% (at most 2 min). */
export function timerTone(left: number, total: number) {
  if (left <= Math.min(120, total * 0.1)) return { color: '#e0453a', text: 'text-rose-600 dark:text-rose-400', urgent: true };
  if (left <= Math.min(600, total * 0.3)) return { color: '#e8920c', text: 'text-amber-700 dark:text-amber-400', urgent: false };
  return { color: '#3b8fd6', text: 'text-ink dark:text-white', urgent: false };
}

/** Round clock: the coloured arc shrinks as time runs out. */
export const TimerRing: React.FC<{ left: number; total: number; lang: Language; size?: number; label: string }> = ({ left, total, lang, size = 64, label }) => {
  const t = timerTone(left, total);
  const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const r = 42, c = 2 * Math.PI * r;
  const mm = String(Math.floor(Math.max(0, left) / 60)).padStart(2, '0');
  const ss = String(Math.max(0, left) % 60).padStart(2, '0');
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={label}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-slate-200 dark:text-slate-700" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={t.color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 1s linear, stroke .4s' }} />
      </svg>
      <span className={`absolute inset-0 grid place-items-center font-display font-bold tabular-nums ${t.text} ${t.urgent ? 'qz-pulse' : ''}`}
        style={{ fontSize: size * 0.24 }} aria-live="off">
        {num(`${mm}:${ss}`, lang)}
      </span>
    </div>
  );
};

/** Little green tick sticker on the corner of a finished set. */
export const TickSticker: React.FC = () => (
  <span className="qz-tick" aria-hidden="true"><Check className="w-5 h-5" strokeWidth={3.5} /></span>
);
