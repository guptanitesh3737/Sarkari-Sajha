import React, { useId } from 'react';
import './characters.css';

/**
 * SarkariSajha character cast — two friendly Nepali students (Aarav, with a
 * dhaka topi and sky hoodie; Sita, with a ponytail and coral kurta) in six
 * poses. Pure inline SVG so individual parts can animate via characters.css.
 * Decorative only: always aria-hidden and pointer-events: none.
 */
export type CharacterPose = 'wave' | 'search' | 'think' | 'cheer' | 'read' | 'sleep';

interface CharacterProps {
  pose: CharacterPose;
  /** CSS size (px number or any length). Defaults to 160. */
  size?: number | string;
  className?: string;
  /** Soft sky blob behind the character. */
  backdrop?: boolean;
  /** Turn idle animation off (static render / exports). */
  still?: boolean;
}

type Who = 'boy' | 'girl';
type Eyes = 'open' | 'happy' | 'closed' | 'up' | 'side' | 'down';
type Mouth = 'smile' | 'open' | 'hmm' | 'o';

const WHO: Record<CharacterPose, Who> = {
  wave: 'girl',
  search: 'boy',
  think: 'girl',
  cheer: 'boy',
  read: 'girl',
  sleep: 'boy',
};

const INK = '#1C1222';
const LIP = '#5A2A20';
const SKIN_SHADE = '#C98763';

export const Character: React.FC<CharacterProps> = ({ pose, size = 160, className = '', backdrop = true, still = false }) => {
  const raw = useId();
  const uid = 'ssc' + raw.replace(/[^a-zA-Z0-9_-]/g, '');
  const u = (n: string) => `${uid}-${n}`;
  const url = (n: string) => `url(#${u(n)})`;
  const who = WHO[pose];
  const top = who === 'boy' ? url('sky') : url('coral');
  const topDark = who === 'boy' ? '#2F79BD' : '#C24E43';

  const arm = (d: string, hand: [number, number], key?: string, color = top) => (
    <g key={key}>
      <path d={d} fill="none" stroke={color} strokeWidth={13} strokeLinecap="round" />
      <circle cx={hand[0]} cy={hand[1]} r={6.8} fill={url('skin')} />
    </g>
  );

  const eyes = (kind: Eyes) => {
    if (kind === 'happy')
      return (
        <g fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round">
          <path d="M84 72q4-6 8 0" />
          <path d="M108 72q4-6 8 0" />
        </g>
      );
    if (kind === 'closed')
      return (
        <g fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round">
          <path d="M83.5 70q4.5 4 9 0" />
          <path d="M107.5 70q4.5 4 9 0" />
        </g>
      );
    const dx = kind === 'side' ? 2.2 : kind === 'up' ? 1.4 : 0;
    const dy = kind === 'up' ? -2 : kind === 'down' ? 1.8 : 0;
    return (
      <g className="ss-ch-eyes">
        <ellipse cx={88 + dx} cy={70 + dy} rx={3.5} ry={kind === 'down' ? 2.6 : 4.1} fill={INK} />
        <ellipse cx={112 + dx} cy={70 + dy} rx={3.5} ry={kind === 'down' ? 2.6 : 4.1} fill={INK} />
        <circle cx={89.3 + dx} cy={68.4 + dy} r={1.25} fill="#fff" />
        <circle cx={113.3 + dx} cy={68.4 + dy} r={1.25} fill="#fff" />
      </g>
    );
  };

  const mouth = (kind: Mouth) => {
    if (kind === 'open')
      return (
        <g>
          <path d="M92.5 81h15q0 10-7.5 10t-7.5-10z" fill={LIP} />
          <ellipse cx={100} cy={88.2} rx={4} ry={2.2} fill="#E8836F" />
        </g>
      );
    if (kind === 'hmm') return <path d="M95 84q5-2.5 10 0.5" fill="none" stroke={LIP} strokeWidth={2.6} strokeLinecap="round" />;
    if (kind === 'o') return <ellipse cx={100} cy={84} rx={2.6} ry={3} fill={LIP} />;
    return <path d="M94 81.5q6 5.5 12 0" fill="none" stroke={LIP} strokeWidth={2.6} strokeLinecap="round" />;
  };

  const brows = (raised = false) => (
    <g fill="none" stroke="#2A1B2E" strokeWidth={2.2} strokeLinecap="round" opacity={0.85}>
      <path d={raised ? 'M83 58.5q5-3.5 10-0.5' : 'M83 61q5-2.5 10 0'} />
      <path d={raised ? 'M107 59q5-4 10 0' : 'M107 61q5-2.5 10 0'} />
    </g>
  );

  const hair =
    who === 'boy' ? (
      <g>
        <path d="M67 70c-3-30 15-44 34-44 21 0 35 15 31 44-4-14-14-22-26-24-8 8-24 12-39 24z" fill={url('hair')} />
        {/* dhaka topi */}
        <g transform="rotate(-6 100 36)">
          <path d="M74 44q26-9 52 0l-4-19q-22-7-44 0z" fill="#E06B5F" />
          <path d="M77 33l5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4" fill="none" stroke="#FFF4E6" strokeWidth={2} strokeLinejoin="round" />
          <path d="M75.5 39.5q24.5-8 49 0" fill="none" stroke="#0b1220" strokeWidth={2.2} opacity={0.55} />
          <circle cx={86} cy={27} r={1.6} fill="#F59E0B" />
          <circle cx={100} cy={24.5} r={1.6} fill="#5EA9E2" />
          <circle cx={114} cy={26.5} r={1.6} fill="#F59E0B" />
          <path d="M80 27q8-3 14-3.5" stroke="#fff" strokeOpacity={0.35} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </g>
      </g>
    ) : (
      <g>
        <path d="M68 74c-5-31 13-47 33-47 21 0 36 16 32 47-5-15-15-22-29-24-10 10-23 17-36 24z" fill={url('hair')} />
        <ellipse cx={80} cy={46} rx={8} ry={4} fill="#fff" opacity={0.14} transform="rotate(-30 80 46)" />
        <circle cx={127} cy={40} r={4.2} fill="#F59E0B" />
      </g>
    );

  const ponytail =
    who === 'girl' ? <path d="M128 40c18-4 26 14 20 32-2 8-8 14-12 16 4-10 2-22-10-30z" fill={url('hair')} /> : null;

  const head = (e: Eyes, m: Mouth, raisedBrows = false) => (
    <g>
      {ponytail}
      <rect x={93} y={90} width={14} height={18} rx={6} fill={SKIN_SHADE} />
      <circle cx={67.5} cy={71} r={6} fill="#D79A74" />
      <circle cx={132.5} cy={71} r={6} fill="#D79A74" />
      <circle cx={100} cy={66} r={33} fill={url('skin')} />
      {hair}
      {brows(raisedBrows)}
      {eyes(e)}
      <ellipse cx={80} cy={80} rx={5.5} ry={3.2} fill="#E8836F" opacity={0.45} />
      <ellipse cx={120} cy={80} rx={5.5} ry={3.2} fill="#E8836F" opacity={0.45} />
      {mouth(m)}
    </g>
  );

  const body = (
    <g>
      {/* legs + shoes */}
      <rect x={83} y={152} width={15} height={30} rx={7} fill={url('pants')} />
      <rect x={102} y={152} width={15} height={30} rx={7} fill={url('pants')} />
      <rect x={78} y={175} width={22} height={11} rx={5.5} fill="#fff" />
      <rect x={100} y={175} width={22} height={11} rx={5.5} fill="#fff" />
      <path d="M81 181h16M103 181h16" stroke={who === 'boy' ? '#E06B5F' : '#3B8FD6'} strokeWidth={2.6} strokeLinecap="round" />
      {/* torso */}
      <path d="M70 158v-30a24 24 0 0 1 24-24h12a24 24 0 0 1 24 24v30a6 6 0 0 1-6 6H76a6 6 0 0 1-6-6z" fill={top} />
      <path d="M78 122q4-9 12-12" stroke="#fff" strokeOpacity={0.25} strokeWidth={6} strokeLinecap="round" fill="none" />
      {who === 'boy' ? (
        <g>
          <path d="M86 106q14 13 28 0" fill="none" stroke={topDark} strokeWidth={4} strokeLinecap="round" />
          <path d="M95 113v9M105 113v9" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
          <path d="M84 142h32v9a5 5 0 0 1-5 5H89a5 5 0 0 1-5-5z" fill={topDark} opacity={0.35} />
        </g>
      ) : (
        <g>
          <path d="M91 104.5l9 11 9-11z" fill="#FFF1E8" />
          <path d="M70 146h60" stroke="#F59E0B" strokeWidth={3} opacity={0.9} />
          <path d="M70 151h60" stroke="#FFF1E8" strokeWidth={1.6} strokeDasharray="3 3" opacity={0.7} />
        </g>
      )}
    </g>
  );

  const star = (x: number, y: number, r: number, fill: string, cls = '') => (
    <path
      className={cls}
      d={`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z`}
      fill={fill}
    />
  );

  let figure: React.ReactNode;
  let extras: React.ReactNode = null;
  let bodyCls = 'ss-ch-bob';

  switch (pose) {
    case 'wave':
      figure = (
        <>
          {body}
          {arm('M75 114Q62 132 65 150', [65, 152])}
          {head('open', 'open', true)}
          <g className="ss-ch-wave">
            {arm('M124 114Q143 106 147 82', [148, 77])}
            <g fill="none" stroke="#5EA9E2" strokeWidth={3} strokeLinecap="round" className="ss-ch-fade">
              <path d="M160 70q5 6 0 13" />
              <path d="M167 64q8 10 0 24" />
            </g>
          </g>
        </>
      );
      break;
    case 'search':
      figure = (
        <>
          {body}
          {arm('M75 114Q62 132 65 150', [65, 152])}
          {head('side', 'smile', true)}
          <g className="ss-ch-search">
            {arm('M124 114Q144 130 141 108', [141, 106])}
            <path className="ss-ch-lens" d="M143 103l9-12" stroke="#334155" strokeWidth={6.5} strokeLinecap="round" />
            <circle className="ss-ch-lens" cx={160} cy={80} r={16} fill="#CFE8FA" fillOpacity={0.55} stroke="#334155" strokeWidth={5} />
            <path d="M151 74q3-6 9-7" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
            <circle cx={141} cy={106} r={6.8} fill={url('skin')} />
          </g>
        </>
      );
      extras = (
        <g className="ss-ch-twinkle">
          {star(176, 50, 6, '#F59E0B')}
          {star(30, 70, 5, '#5EA9E2')}
        </g>
      );
      break;
    case 'think':
      figure = (
        <>
          {body}
          {arm('M76 116Q86 140 110 132', [111, 131])}
          {head('up', 'hmm')}
          {arm('M124 114Q138 134 117 98', [116, 96])}
        </>
      );
      extras = (
        <g>
          <circle className="ss-ch-dot1" cx={138} cy={42} r={3.4} fill="#fff" stroke="#B3DBF7" strokeWidth={1.5} />
          <circle className="ss-ch-dot2" cx={148} cy={31} r={5} fill="#fff" stroke="#B3DBF7" strokeWidth={1.5} />
          <g className="ss-ch-bubble">
            <path
              d="M152 34a12 12 0 0 1 2-22 16 16 0 0 1 26-2 11 11 0 0 1 10 17 10 10 0 0 1-10 12h-22a9 9 0 0 1-6-5z"
              fill="#fff"
              stroke="#B3DBF7"
              strokeWidth={1.5}
            />
            <path d="M163 17q1-6 7-6t6 6q0 4-6 6.5v3" fill="none" stroke="#0B1220" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={170} cy={32.5} r={2} fill="#0B1220" />
          </g>
        </g>
      );
      break;
    case 'cheer':
      bodyCls = 'ss-ch-jump';
      figure = (
        <>
          <g className="ss-ch-armL">{arm('M77 113Q60 104 58 80', [57, 75])}</g>
          <g className="ss-ch-armR">{arm('M123 113Q140 104 142 80', [143, 75])}</g>
          {body}
          {head('happy', 'open', true)}
        </>
      );
      extras = (
        <g className="ss-ch-confetti">
          <rect x={30} y={28} width={7} height={4} rx={1.5} fill="#F59E0B" />
          <rect x={160} y={22} width={7} height={4} rx={1.5} fill="#F43F5E" />
          <circle cx={48} cy={50} r={3} fill="#5EA9E2" />
          <rect x={150} y={52} width={6} height={4} rx={1.5} fill="#059669" />
          <circle cx={172} cy={84} r={2.6} fill="#F59E0B" />
          <rect x={22} y={92} width={6} height={4} rx={1.5} fill="#F43F5E" />
          <circle cx={84} cy={14} r={2.6} fill="#059669" />
          <rect x={116} y={10} width={6} height={4} rx={1.5} fill="#5EA9E2" />
          {star(36, 128, 5, '#F59E0B')}
          {star(168, 122, 5, '#5EA9E2')}
        </g>
      );
      break;
    case 'read':
      figure = (
        <>
          {arm('M76 114Q63 132 72 139', [72, 139], 'l')}
          {arm('M124 114Q137 132 128 139', [128, 139], 'r')}
          {body}
          {head('down', 'smile')}
          {/* open book */}
          <g>
            <path d="M66 120l34 7 34-7v28l-34 7-34-7z" fill="#3B8FD6" />
            <path d="M70 119l30 6v26l-30-6z" fill="#FFF8F1" />
            <path d="M130 119l-30 6v26l30-6z" fill="#fff" />
            <path d="M75 127l19 4M75 133l19 4M75 139l13 3M106 131l19-4M106 137l19-4" stroke="#CFE8FA" strokeWidth={2} strokeLinecap="round" />
            <path className="ss-ch-page" d="M100 125l28-5.6v26L100 151z" fill="#F3F9FE" stroke="#E4F2FC" strokeWidth={1} />
            <path d="M100 125v26" stroke="#B3DBF7" strokeWidth={1.5} />
          </g>
          <circle cx={72} cy={139} r={6.8} fill={url('skin')} />
          <circle cx={128} cy={139} r={6.8} fill={url('skin')} />
        </>
      );
      extras = (
        <g className="ss-ch-twinkle">
          {star(40, 48, 6, '#F59E0B')}
          {star(162, 40, 5, '#5EA9E2')}
          {star(170, 66, 3.5, '#F43F5E')}
        </g>
      );
      break;
    case 'sleep':
      bodyCls = 'ss-ch-breathe';
      figure = (
        <>
          {body}
          {arm('M125 114Q138 132 135 150', [135, 152])}
          <g transform="rotate(-7 100 100)">{head('closed', 'o')}</g>
          {/* mug */}
          <g>
            <path d="M112 126a7 7 0 0 1 0 14" fill="none" stroke="#fff" strokeWidth={4} />
            <rect x={90} y={120} width={22} height={24} rx={5} fill="#fff" />
            <ellipse cx={101} cy={121.5} rx={9} ry={2.4} fill="#7A4A32" />
            <rect x={90} y={131} width={22} height={5} fill="#5EA9E2" />
          </g>
          {arm('M76 114Q70 136 88 134', [89, 133])}
          <g fill="none" stroke="#B3DBF7" strokeWidth={2.6} strokeLinecap="round">
            <path className="ss-ch-steam" d="M97 114q-3-4 0-8t0-8" />
            <path className="ss-ch-steam ss-ch-d2" d="M105 114q-3-4 0-8t0-8" />
          </g>
        </>
      );
      extras = (
        <g fill="none" stroke="#3B8FD6" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path className="ss-ch-z" d="M140 46h9l-9 10h9" />
          <path className="ss-ch-z ss-ch-d2" d="M154 30h11l-11 12h11" />
          <path className="ss-ch-z ss-ch-d3" d="M170 12h13l-13 14h13" />
        </g>
      );
      break;
  }

  const dim = typeof size === 'number' ? `${size}px` : size;

  return (
    <svg
      viewBox="0 0 200 200"
      width={dim}
      height={dim}
      className={`ss-ch ss-ch--${pose} ${still ? 'ss-ch-still' : ''} ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={u('skin')} cx=".38" cy=".3" r=".8">
          <stop offset="0" stopColor="#F2C4A2" />
          <stop offset="1" stopColor="#D79A74" />
        </radialGradient>
        <linearGradient id={u('hair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B2A40" />
          <stop offset="1" stopColor="#1A1120" />
        </linearGradient>
        <linearGradient id={u('sky')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7CC0F0" />
          <stop offset="1" stopColor="#3B8FD6" />
        </linearGradient>
        <linearGradient id={u('coral')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F59A8C" />
          <stop offset="1" stopColor="#D2574B" />
        </linearGradient>
        <linearGradient id={u('pants')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#33466B" />
          <stop offset="1" stopColor="#1E2A44" />
        </linearGradient>
      </defs>
      {backdrop && <circle className="ss-ch-bg" cx={100} cy={106} r={80} fill="#E4F2FC" />}
      <ellipse className="ss-ch-shadow" cx={100} cy={189} rx={40} ry={5.5} fill="#0B1220" opacity={0.12} />
      {extras}
      <g className={bodyCls}>{figure}</g>
    </svg>
  );
};

export default Character;
