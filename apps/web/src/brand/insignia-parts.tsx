// The drawings behind every Insignia part (AR-0386, 0120), on a 100 × 100 grid centered at 50, 50.
// Frames give the outer shape (the field is clipped to it and the edge drawn along it), fields a
// pattern over the field color, symbols the central mark. Colors come in as CSS values (palette
// tokens); nothing here names a color. Fine detail is dropped below `DETAIL_MIN_SIZE` pixels.
import type { ReactNode } from 'react';

/** Below this size (px), patterns and inner rings are dropped so the Insignia stays legible. */
export const DETAIL_MIN_SIZE = 40;

export interface Paint {
  readonly field: string;
  readonly pattern: string;
  readonly symbol: string;
  readonly edge: string;
}

/** Points of an n-pointed star (or a gear-like ring) as an SVG points string. */
function star(points: number, outer: number, inner: number, rotate = -90): string {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rotate + (i * 180) / points) * Math.PI) / 180;
    out.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return out.join(' ');
}

/** A gear outline: square-ish teeth around a ring. */
function gear(teeth: number, outer: number, inner: number): string {
  const out: string[] = [];
  const step = 360 / teeth;
  for (let i = 0; i < teeth; i++) {
    const base = -90 + i * step;
    for (const [da, r] of [
      [-step * 0.22, inner],
      [-step * 0.14, outer],
      [step * 0.14, outer],
      [step * 0.22, inner],
    ] as const) {
      const a = ((base + da) * Math.PI) / 180;
      out.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
    }
  }
  return out.join(' ');
}

export interface FrameDrawing {
  /** The outer shape as an SVG path; the field is clipped to it and the edge stroked along it. */
  readonly shape: string;
  /** Extra edge detail drawn on top, at full size only. */
  readonly detail?: (paint: Paint) => ReactNode;
}

const circle = (r: number) =>
  `M${50 - r} 50 A${r} ${r} 0 1 0 ${50 + r} 50 A${r} ${r} 0 1 0 ${50 - r} 50 Z`;
const polygon = (points: string) => `M${points.split(' ').join(' L')} Z`;

export const FRAMES: Readonly<Record<string, FrameDrawing>> = {
  disc: { shape: circle(46) },
  'double-disc': {
    shape: circle(46),
    detail: (p) => (
      <circle cx="50" cy="50" r="39" fill="none" style={{ stroke: p.edge }} strokeWidth="2" />
    ),
  },
  shield: { shape: 'M50 4 L90 14 V48 C90 74 72 90 50 96 C28 90 10 74 10 48 V14 Z' },
  hexagon: { shape: polygon('50,4 90,27 90,73 50,96 10,73 10,27') },
  octagon: { shape: polygon('31,6 69,6 94,31 94,69 69,94 31,94 6,69 6,31') },
  diamond: { shape: polygon('50,3 97,50 50,97 3,50') },
  chevron: { shape: 'M8 8 H92 V62 L50 94 L8 62 Z' },
};

const STARFIELD_DOTS: readonly (readonly [number, number, number])[] = [
  [18, 22, 1.6],
  [34, 12, 1.1],
  [70, 16, 1.4],
  [86, 30, 1.1],
  [12, 46, 1.2],
  [26, 70, 1.5],
  [44, 86, 1.1],
  [64, 84, 1.6],
  [84, 66, 1.2],
  [90, 50, 1.4],
  [56, 8, 1],
  [8, 62, 1],
  [76, 88, 1],
  [20, 86, 1.1],
];

/** Field patterns, drawn in the pattern color over the field color. */
export const FIELDS: Readonly<Record<string, (paint: Paint) => ReactNode>> = {
  plain: () => null,
  split: (p) => <rect x="50" y="0" width="50" height="100" style={{ fill: p.pattern }} />,
  quartered: (p) => (
    <>
      <rect x="0" y="0" width="50" height="50" style={{ fill: p.pattern }} />
      <rect x="50" y="50" width="50" height="50" style={{ fill: p.pattern }} />
    </>
  ),
  band: (p) => <polygon points="0,72 72,0 100,0 100,28 28,100 0,100" style={{ fill: p.pattern }} />,
  hatch: (p) => (
    <g style={{ stroke: p.pattern }} strokeWidth="2.5">
      {Array.from({ length: 14 }, (_, i) => {
        const x = -40 + i * 10;
        return <line key={x} x1={x} y1="100" x2={x + 100} y2="0" />;
      })}
    </g>
  ),
  rings: (p) => (
    <g fill="none" style={{ stroke: p.pattern }} strokeWidth="3">
      {[14, 26, 38, 50].map((r) => (
        <circle key={r} cx="50" cy="50" r={r} />
      ))}
    </g>
  ),
  starfield: (p) => (
    <g style={{ fill: p.pattern }}>
      {STARFIELD_DOTS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r * 1.4} />
      ))}
    </g>
  ),
};

/** The central marks, in the symbol color; a few cut details in the field color. */
export const SYMBOLS: Readonly<Record<string, (paint: Paint) => ReactNode>> = {
  'star-four': (p) => <polygon points={star(4, 28, 8)} style={{ fill: p.symbol }} />,
  'star-five': (p) => <polygon points={star(5, 27, 11)} style={{ fill: p.symbol }} />,
  'star-eight': (p) => <polygon points={star(8, 27, 13, -90)} style={{ fill: p.symbol }} />,
  // Swooping down from the upper left to the lower right, its tail curving behind it.
  comet: (p) => (
    <g style={{ fill: p.symbol }} transform="translate(50 50) scale(0.78) translate(-50 -50)">
      <path d="M16 22 Q38 58 55.5 69.6 L68.5 54.4 Q44 38 16 22 Z" opacity="0.55" />
      <path d="M28 30 Q44 52 58 64 L64 58 Q48 44 28 30 Z" opacity="0.8" />
      <circle cx="62" cy="62" r="10" />
    </g>
  ),
  planet: (p) => (
    <g>
      <circle cx="50" cy="50" r="20" style={{ fill: p.symbol }} />
      <path d="M31 44 Q50 52 69 44" fill="none" style={{ stroke: p.field }} strokeWidth="3" />
      <path d="M33 58 Q50 64 67 58" fill="none" style={{ stroke: p.field }} strokeWidth="2" />
    </g>
  ),
  'ringed-planet': (p) => (
    <g>
      <circle cx="50" cy="50" r="14" style={{ fill: p.symbol }} />
      <ellipse
        cx="50"
        cy="50"
        rx="29"
        ry="8"
        transform="rotate(-18 50 50)"
        fill="none"
        style={{ stroke: p.symbol }}
        strokeWidth="3.5"
      />
    </g>
  ),
  orbit: (p) => (
    <g>
      <circle cx="50" cy="50" r="8" style={{ fill: p.symbol }} />
      <ellipse
        cx="50"
        cy="50"
        rx="27"
        ry="12"
        transform="rotate(-30 50 50)"
        fill="none"
        style={{ stroke: p.symbol }}
        strokeWidth="3"
      />
      <circle cx="72" cy="38" r="4.5" style={{ fill: p.symbol }} />
    </g>
  ),
  crescent: (p) => (
    <path d="M60 24 A28 28 0 1 0 60 76 A30 30 0 0 1 60 24 Z" style={{ fill: p.symbol }} />
  ),
  sun: (p) => (
    <g style={{ fill: p.symbol, stroke: p.symbol }}>
      <circle cx="50" cy="50" r="12" />
      <g strokeWidth="4" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line
              key={i}
              x1={(50 + 18 * Math.cos(a)).toFixed(2)}
              y1={(50 + 18 * Math.sin(a)).toFixed(2)}
              x2={(50 + 27 * Math.cos(a)).toFixed(2)}
              y2={(50 + 27 * Math.sin(a)).toFixed(2)}
            />
          );
        })}
      </g>
    </g>
  ),
  arrowhead: (p) => <polygon points="50,20 76,76 50,62 24,76" style={{ fill: p.symbol }} />,
  'double-chevron': (p) => (
    <g fill="none" style={{ stroke: p.symbol }} strokeWidth="8" strokeLinejoin="miter">
      <polyline points="28,46 50,30 72,46" />
      <polyline points="28,68 50,52 72,68" />
    </g>
  ),
  // Spread wings in three feather rows, rising from a small disc; scaled in to fit every frame.
  wings: (p) => (
    <g style={{ fill: p.symbol }} transform="translate(50 54) scale(0.7) translate(-50 -50)">
      <polygon points="45,44 6,28 13,37 45,50" />
      <polygon points="45,51 13,39 19,46 45,56" />
      <polygon points="45,57 20,48 27,55 45,61" />
      <polygon points="55,44 94,28 87,37 55,50" />
      <polygon points="55,51 87,39 81,46 55,56" />
      <polygon points="55,57 80,48 73,55 55,61" />
      <circle cx="50" cy="52" r="7" />
    </g>
  ),
  crystal: (p) => (
    <g>
      <polygon points="50,18 65,35 61,74 50,84 39,74 35,35" style={{ fill: p.symbol }} />
      <path
        d="M50 18 V84 M35 35 L50 44 L65 35"
        fill="none"
        style={{ stroke: p.field }}
        strokeWidth="1.8"
      />
    </g>
  ),
  helix: (p) => (
    <g fill="none" style={{ stroke: p.symbol }} strokeLinecap="round">
      <path d="M38 20 C64 32 64 42 50 50 C36 58 36 68 62 80" strokeWidth="4.5" />
      <path d="M62 20 C36 32 36 42 50 50 C64 58 64 68 38 80" strokeWidth="4.5" />
      <path d="M44 28 H56 M44 72 H56 M41 37 H59 M41 63 H59" strokeWidth="2.5" />
    </g>
  ),
  compass: (p) => (
    <g>
      <circle cx="50" cy="50" r="20" fill="none" style={{ stroke: p.symbol }} strokeWidth="2.5" />
      <polygon points={star(4, 30, 6)} style={{ fill: p.symbol }} />
    </g>
  ),
  gear: (p) => (
    <g>
      <polygon points={gear(9, 28, 21)} style={{ fill: p.symbol }} />
      <circle cx="50" cy="50" r="8" style={{ fill: p.field }} />
    </g>
  ),
  atom: (p) => (
    <g>
      <g fill="none" style={{ stroke: p.symbol }} strokeWidth="2.8">
        {[0, 60, 120].map((r) => (
          <ellipse key={r} cx="50" cy="50" rx="28" ry="10" transform={`rotate(${r} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="6" style={{ fill: p.symbol }} />
    </g>
  ),
  tower: (p) => (
    <g style={{ fill: p.symbol }}>
      <polygon points="45,28 55,28 60,72 40,72" />
      <rect x="36" y="72" width="28" height="7" />
      <rect x="48.5" y="16" width="3" height="12" />
      <circle cx="50" cy="16" r="3" />
    </g>
  ),
};
