// The starfield behind the sign-in pages (AR-0380, AR-0399; 0118, 0123): drawn in code as SVG from a
// fixed seed with the sim's seeded RNG (never Math.random), so it is the same on every load and costs
// no image. Faint haze, a dust band and, optionally, a planet's curved horizon. Decoration only:
// hidden from screen readers.
//
// Still by default. `animated` brings it to life, slowly: stars twinkle, dust drifts along the band,
// a rare shooting star falls, and the planet turns under its clouds while its atmosphere breathes.
// A browser repaints a whole SVG when anything in it moves, so the animated scene is a stack of SVGs
// sharing one view box: the costly still parts (the blurred atmosphere, most of the stars) sit in
// layers that never repaint, and only light layers move. CSS does all the moving (transforms and
// opacity), and reduced motion stops it, leaving the same scene still.
import type { Seed } from '@astral-reach/sim';
import { useId, useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  FIELD_SIZE,
  PLANET,
  STARFIELD_SEED,
  SURFACE_PERIOD,
  motion,
  starfield,
  type Motion,
  type Star,
} from './starfield-scene';
import styles from './Starfield.module.css';

export {
  FIELD_SIZE,
  DUST_CENTER,
  MOTE_COUNT,
  PLANET,
  STARFIELD_SEED,
  STREAK_COUNT,
  SURFACE_PERIOD,
  TWINKLE_SHARE,
  motion,
  starfield,
  type Motion,
  type Star,
} from './starfield-scene';

export interface StarfieldProps {
  readonly seed?: Seed;
  readonly count?: number;
  /** Draw a planet's horizon along the bottom. */
  readonly horizon?: boolean;
  /** Bring the scene to life (0123). Reduced motion keeps it still. */
  readonly animated?: boolean;
  readonly className?: string | undefined;
}

const VIEW_BOX = `0 0 ${FIELD_SIZE} ${FIELD_SIZE}`;

/** Custom properties the stylesheet's animations read. */
type Vars = CSSProperties & Record<`--${string}`, string | number>;

interface Scene {
  readonly stars: readonly Star[];
  /** The moving layers, generated the first time they're needed. */
  readonly motion: () => Motion;
}

/** Scenes by seed and star count: the sign-in pages draw the same one on every visit. */
const scenes = new Map<string, Scene>();

function cachedScene(seed: Seed, count: number): Scene {
  const key = `${seed.join('.')}/${count}`;
  let scene = scenes.get(key);
  if (scene === undefined) {
    const stars = starfield(seed, count);
    let moving: Motion | undefined;
    scene = { stars, motion: () => (moving ??= motion(seed, stars)) };
    scenes.set(key, scene);
  }
  return scene;
}

function join(...names: readonly (string | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

export function Starfield({
  seed = STARFIELD_SEED,
  count = 280,
  horizon = false,
  animated = false,
  className,
}: StarfieldProps) {
  const id = useId();
  const scene = useMemo(() => cachedScene(seed, count), [seed, count]);
  const stars = scene.stars;
  const moving = animated ? scene.motion() : null;

  if (moving === null) {
    return (
      <svg
        className={join(styles.field, className)}
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
      >
        <Sky id={id} />
        <StarDots stars={stars} />
        <Glints stars={stars} />
        {horizon && (
          <>
            <Atmosphere id={id} />
            <Planet id={id} />
          </>
        )}
      </svg>
    );
  }

  const twinkling = new Set(moving.twinkles.map((t) => t.index));
  return (
    <div className={join(styles.layers, className)} aria-hidden="true" data-animated="true">
      <Layer>
        <Sky id={id} />
        <StarDots stars={stars.filter((star, i) => !star.glint && !twinkling.has(i))} />
      </Layer>
      <Layer>
        <Twinkles stars={stars} motion={moving} />
      </Layer>
      <Layer>
        <Motes motion={moving} />
        <Streaks id={id} motion={moving} />
      </Layer>
      {horizon && (
        <>
          <Layer className={styles.breathe}>
            <Atmosphere id={id} />
          </Layer>
          <Layer>
            <Planet id={id} surface={moving} />
          </Layer>
        </>
      )}
    </div>
  );
}

function Layer({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <svg
      className={join(styles.layer, className)}
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Deep space, the haze in the upper right and the faint dust band. */
function Sky({ id }: { id: string }) {
  const haze = `${id}-haze`;
  const dust = `${id}-dust`;
  return (
    <>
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
      </defs>
      <rect className={styles.space} width={FIELD_SIZE} height={FIELD_SIZE} />
      <rect width={FIELD_SIZE} height={FIELD_SIZE} fill={`url(#${haze})`} />
      <rect width={FIELD_SIZE} height={FIELD_SIZE} fill={`url(#${dust})`} />
    </>
  );
}

function StarDots({ stars }: { stars: readonly Star[] }) {
  return (
    <g className={styles.stars}>
      {stars.map((star, i) => (
        <circle key={i} cx={star.x} cy={star.y} r={star.r} opacity={star.opacity} />
      ))}
    </g>
  );
}

function glintPath(star: Star): string {
  const arm = star.r * 5;
  return `M${star.x - arm} ${star.y}H${star.x + arm}M${star.x} ${star.y - arm}V${star.y + arm}`;
}

function Glints({ stars }: { stars: readonly Star[] }) {
  return (
    <g className={styles.glints}>
      {stars
        .filter((star) => star.glint)
        .map((star, i) => (
          <path key={i} d={glintPath(star)} opacity={star.opacity * 0.6} />
        ))}
    </g>
  );
}

/** The twinkling stars, and the bright stars with their glints, each pulsing on its own cycle. */
function Twinkles({ stars, motion: m }: { stars: readonly Star[]; motion: Motion }) {
  return (
    <>
      <g className={styles.stars}>
        {m.twinkles.map((t) => {
          const star = stars[t.index];
          if (star === undefined) return null;
          return (
            <circle
              key={t.index}
              className={styles.twinkle}
              cx={star.x}
              cy={star.y}
              r={star.r}
              opacity={star.opacity}
              style={cycleVars(star.opacity, t.low, t.period, t.delay)}
            />
          );
        })}
      </g>
      {m.glints.map((t) => {
        const star = stars[t.index];
        if (star === undefined) return null;
        return (
          <g
            key={t.index}
            className={styles.twinkle}
            style={cycleVars(1, t.low, t.period, t.delay)}
          >
            <circle
              className={styles.bright}
              cx={star.x}
              cy={star.y}
              r={star.r}
              opacity={star.opacity}
            />
            <path className={styles.glint} d={glintPath(star)} opacity={star.opacity * 0.6} />
          </g>
        );
      })}
    </>
  );
}

function cycleVars(opacity: number, low: number, period: number, delay: number): Vars {
  return {
    '--twinkle-high': opacity,
    '--twinkle-low': Math.round(opacity * low * 100) / 100,
    '--twinkle-period': `${period}s`,
    '--twinkle-delay': `${delay}s`,
  };
}

function Motes({ motion: m }: { motion: Motion }) {
  return (
    <g className={styles.motes}>
      {m.motes.map((mote, i) => (
        <circle
          key={i}
          className={styles.mote}
          cx={mote.x}
          cy={mote.y}
          r={mote.r}
          opacity={mote.opacity}
          style={
            {
              '--mote-opacity': mote.opacity,
              '--mote-from-x': `${mote.from.x}px`,
              '--mote-from-y': `${mote.from.y}px`,
              '--mote-to-x': `${mote.to.x}px`,
              '--mote-to-y': `${mote.to.y}px`,
              '--mote-duration': `${mote.duration}s`,
              '--mote-delay': `${mote.delay}s`,
            } as Vars
          }
        />
      ))}
    </g>
  );
}

function Streaks({ id, motion: m }: { id: string; motion: Motion }) {
  return (
    <>
      <defs>
        {m.streaks.map((s, i) => (
          <linearGradient
            key={i}
            id={`${id}-streak-${i}`}
            gradientUnits="userSpaceOnUse"
            x1={s.tail.x}
            y1={s.tail.y}
            x2={s.head.x}
            y2={s.head.y}
          >
            <stop offset="0" style={{ stopColor: 'var(--color-text-display)', stopOpacity: 0 }} />
            <stop offset="1" style={{ stopColor: 'var(--color-text-display)', stopOpacity: 0.9 }} />
          </linearGradient>
        ))}
      </defs>
      {m.streaks.map((s, i) => (
        <line
          key={i}
          className={styles.streak}
          x1={s.tail.x}
          y1={s.tail.y}
          x2={s.head.x}
          y2={s.head.y}
          stroke={`url(#${id}-streak-${i})`}
          style={
            {
              '--streak-x': `${s.travel.x}px`,
              '--streak-y': `${s.travel.y}px`,
              '--streak-period': `${s.period}s`,
              '--streak-delay': `${s.delay}s`,
            } as Vars
          }
        />
      ))}
    </>
  );
}

/** The soft glow of the planet's atmosphere along its edge. */
function Atmosphere({ id }: { id: string }) {
  const blur = `${id}-blur`;
  return (
    <>
      <defs>
        <filter id={blur} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <circle
        className={styles.atmosphere}
        cx={PLANET.cx}
        cy={PLANET.cy}
        r={PLANET.r}
        filter={`url(#${blur})`}
      />
    </>
  );
}

/**
 * The planet's lit face and rim. With a surface (animated), its continents and clouds turn beneath
 * a shading that darkens toward the limb, so they read as lying on a sphere. Each surface layer is
 * drawn three times, one period apart, so the scroll loops without a seam.
 */
function Planet({ id, surface }: { id: string; surface?: Motion }) {
  const planet = `${id}-planet`;
  const shade = `${id}-shade`;
  const clip = `${id}-clip`;
  const land = `${id}-land`;
  const clouds = `${id}-clouds`;
  const cloud = `${id}-cloud`;
  const glint = `${id}-glint`;
  const copies = [-SURFACE_PERIOD, 0, SURFACE_PERIOD];
  return (
    <g>
      <defs>
        <radialGradient id={planet} cx="0.5" cy="0" r="0.75">
          <stop offset="0" style={{ stopColor: 'var(--color-planet-lit)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-planet-dark)' }} />
        </radialGradient>
        {surface !== undefined && (
          <>
            <radialGradient id={shade} cx="0.5" cy="0" r="0.75">
              <stop offset="0" style={{ stopColor: 'var(--color-planet-dark)', stopOpacity: 0 }} />
              <stop
                offset="0.5"
                style={{ stopColor: 'var(--color-planet-dark)', stopOpacity: 0.3 }}
              />
              <stop
                offset="1"
                style={{ stopColor: 'var(--color-planet-dark)', stopOpacity: 0.92 }}
              />
            </radialGradient>
            <radialGradient id={cloud}>
              <stop offset="0" style={{ stopColor: 'var(--color-planet-cloud)', stopOpacity: 1 }} />
              <stop offset="1" style={{ stopColor: 'var(--color-planet-cloud)', stopOpacity: 0 }} />
            </radialGradient>
            <clipPath id={clip}>
              <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} />
            </clipPath>
            <radialGradient id={glint} cx="0.5" cy="0.02" r="0.3">
              <stop
                offset="0"
                style={{ stopColor: 'var(--color-planet-cloud)', stopOpacity: 0.1 }}
              />
              <stop offset="1" style={{ stopColor: 'var(--color-planet-cloud)', stopOpacity: 0 }} />
            </radialGradient>
            <g id={land}>
              {surface.land.map((shape, i) => (
                <path key={i} d={shape.d} />
              ))}
            </g>
            <g id={clouds}>
              {surface.clouds.map((shape, i) => (
                <path key={i} d={shape.d} fill={`url(#${cloud})`} opacity={shape.opacity} />
              ))}
            </g>
          </>
        )}
      </defs>
      <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} fill={`url(#${planet})`} />
      {surface !== undefined && (
        <g clipPath={`url(#${clip})`}>
          <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} fill={`url(#${glint})`} />
          <g className={styles.turnLand}>
            {/* The coast first, then the land over it, so overlapping shapes show one outline. */}
            {copies.map((x) => (
              <use key={`coast${x}`} className={styles.coast} href={`#${land}`} x={x} />
            ))}
            {copies.map((x) => (
              <use key={`land${x}`} className={styles.land} href={`#${land}`} x={x} />
            ))}
          </g>
          <g className={styles.turnClouds}>
            {copies.map((x) => (
              <use key={x} href={`#${clouds}`} x={x} />
            ))}
          </g>
          <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} fill={`url(#${shade})`} />
        </g>
      )}
      <circle className={styles.rim} cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} />
    </g>
  );
}
