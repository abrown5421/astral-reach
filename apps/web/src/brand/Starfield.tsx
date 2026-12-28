// The starfield behind the sign-in pages (AR-0380, 0118): drawn in code as SVG from a fixed seed with
// the sim's seeded RNG (never Math.random), so it is the same on every load and costs no image. Faint
// haze, a dust band and, optionally, a planet's curved horizon. Decoration only: hidden from screen
// readers, and still (no animation), so reduced motion needs nothing.
import { createRng, type Seed } from '@astral-reach/sim';
import { useId, useMemo } from 'react';
import styles from './Starfield.module.css';

/** "ASTR" "REAC" "H" and the decision number: any fixed seed would do. */
export const STARFIELD_SEED: Seed = [0x41535452, 0x52454143, 0x48000000, 0x00000118];

/** The drawing's coordinate space: a square the SVG scales to cover its box. */
export const FIELD_SIZE = 1000;

export interface Star {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly opacity: number;
  /** A brighter star drawn with a thin cross of light. */
  readonly glint: boolean;
}

/** The stars for a seed: most scattered evenly, about a third gathered along a diagonal dust band. */
export function starfield(seed: Seed, count: number): readonly Star[] {
  const rng = createRng(seed);
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    let x: number;
    let y: number;
    if (rng.chance(0.35)) {
      // Along the band from the lower left to the upper right, thicker near its middle.
      const along = rng.range(0, FIELD_SIZE);
      const spread = (rng.nextFloat() + rng.nextFloat() + rng.nextFloat() - 1.5) * 220;
      x = along + spread * 0.7;
      y = FIELD_SIZE - along + spread * 0.7;
    } else {
      x = rng.range(0, FIELD_SIZE);
      y = rng.range(0, FIELD_SIZE);
    }
    const bright = rng.chance(0.06);
    stars.push({
      x: clamp(x),
      y: clamp(y),
      r: bright ? rng.range(1.4, 2.2) : rng.range(0.4, 1.3),
      opacity: bright ? rng.range(0.75, 1) : rng.range(0.2, 0.75),
      glint: bright && rng.chance(0.5),
    });
  }
  return stars;
}

function clamp(value: number): number {
  return Math.min(FIELD_SIZE, Math.max(0, value));
}

export interface StarfieldProps {
  readonly seed?: Seed;
  readonly count?: number;
  /** Draw a planet's horizon along the bottom. */
  readonly horizon?: boolean;
  readonly className?: string | undefined;
}

export function Starfield({
  seed = STARFIELD_SEED,
  count = 280,
  horizon = false,
  className,
}: StarfieldProps) {
  const id = useId();
  const stars = useMemo(() => starfield(seed, count), [seed, count]);
  const haze = `${id}-haze`;
  const dust = `${id}-dust`;
  const planet = `${id}-planet`;
  const blur = `${id}-blur`;
  return (
    <svg
      className={[styles.field, className].filter(Boolean).join(' ')}
      viewBox={`0 0 ${FIELD_SIZE} ${FIELD_SIZE}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={haze} cx="0.78" cy="0.18" r="0.6">
          <stop
            offset="0"
            style={{ stopColor: 'var(--color-atmosphere-haze)', stopOpacity: 0.22 }}
          />
          <stop offset="1" style={{ stopColor: 'var(--color-atmosphere-haze)', stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id={dust} x1="0" y1="1" x2="1" y2="0">
          <stop
            offset="0.2"
            style={{ stopColor: 'var(--color-atmosphere-dust)', stopOpacity: 0 }}
          />
          <stop
            offset="0.5"
            style={{ stopColor: 'var(--color-atmosphere-dust)', stopOpacity: 0.07 }}
          />
          <stop
            offset="0.8"
            style={{ stopColor: 'var(--color-atmosphere-dust)', stopOpacity: 0 }}
          />
        </linearGradient>
        <radialGradient id={planet} cx="0.5" cy="0" r="0.75">
          <stop offset="0" style={{ stopColor: 'var(--color-planet-lit)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-planet-dark)' }} />
        </radialGradient>
        <filter id={blur} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect className={styles.space} width={FIELD_SIZE} height={FIELD_SIZE} />
      <rect width={FIELD_SIZE} height={FIELD_SIZE} fill={`url(#${haze})`} />
      <rect width={FIELD_SIZE} height={FIELD_SIZE} fill={`url(#${dust})`} />
      <g className={styles.stars}>
        {stars.map((star, i) => (
          <circle key={i} cx={star.x} cy={star.y} r={star.r} opacity={star.opacity} />
        ))}
      </g>
      <g className={styles.glints}>
        {stars
          .filter((star) => star.glint)
          .map((star, i) => (
            <path
              key={i}
              d={`M${star.x - star.r * 5} ${star.y}H${star.x + star.r * 5}M${star.x} ${star.y - star.r * 5}V${star.y + star.r * 5}`}
              opacity={star.opacity * 0.6}
            />
          ))}
      </g>
      {horizon && (
        <g>
          <circle
            className={styles.atmosphere}
            cx={FIELD_SIZE / 2}
            cy={FIELD_SIZE * 1.72}
            r={FIELD_SIZE * 0.9}
            filter={`url(#${blur})`}
          />
          <circle
            cx={FIELD_SIZE / 2}
            cy={FIELD_SIZE * 1.72}
            r={FIELD_SIZE * 0.9}
            fill={`url(#${planet})`}
          />
          <circle
            className={styles.rim}
            cx={FIELD_SIZE / 2}
            cy={FIELD_SIZE * 1.72}
            r={FIELD_SIZE * 0.9}
          />
        </g>
      )}
    </svg>
  );
}
