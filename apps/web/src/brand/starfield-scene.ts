// The seeded scene behind the sign-in pages (AR-0380, AR-0399; 0118, 0123): the stars, and the layers
// that move when the backdrop is animated (twinkling, drifting dust, shooting stars, and the planet's
// continents and clouds). Pure functions of a seed, using the sim's seeded RNG (never Math.random),
// so the scene is the same on every load. The component draws it; CSS moves it.
import { childSeed, createRng, type Rng, type Seed } from '@astral-reach/sim';

/** "ASTR" "REAC" "H" and the decision number: any fixed seed would do. */
export const STARFIELD_SEED: Seed = [0x41535452, 0x52454143, 0x48000000, 0x00000118];

/** The drawing's coordinate space: a square the SVG scales to cover its box. */
export const FIELD_SIZE = 1000;

/** The planet whose horizon curves along the bottom: only its top cap is in view. */
export const PLANET = { cx: FIELD_SIZE / 2, cy: FIELD_SIZE * 1.72, r: FIELD_SIZE * 0.9 } as const;

/** The planet's surface repeats every this many units as it turns; wider than the visible cap. */
export const SURFACE_PERIOD = 1400;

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
      const spread = bell(rng) * 220;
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

/** A star that dims and brightens: its index in the starfield, and its cycle. */
export interface Twinkle {
  readonly index: number;
  /** Seconds per cycle. */
  readonly period: number;
  /** A negative delay in seconds, so each star starts partway through its cycle. */
  readonly delay: number;
  /** The dimmest opacity, as a share of the star's own. */
  readonly low: number;
}

/** A faint mote of dust drifting outward from behind the emblem, on its own direction (0124). */
export interface Mote {
  /** Where it rests when nothing moves (reduced motion). */
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly opacity: number;
  /** Its offset at the start and the end of its journey, relative to where it rests. */
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
  readonly duration: number;
  readonly delay: number;
}

/** A shooting star: a short streak that flies once per long cycle and is invisible otherwise. */
export interface Streak {
  /** Its head and tail before it flies. */
  readonly head: { readonly x: number; readonly y: number };
  readonly tail: { readonly x: number; readonly y: number };
  /** How far it flies. */
  readonly travel: { readonly x: number; readonly y: number };
  readonly period: number;
  readonly delay: number;
}

/** A shape on the planet's surface (a continent, an island or a cloud), as an SVG path. */
export interface SurfaceShape {
  readonly d: string;
  readonly opacity: number;
}

export interface Motion {
  readonly twinkles: readonly Twinkle[];
  /** Cycles for the glints' slow pulse, one per glint star, in starfield order. */
  readonly glints: readonly Twinkle[];
  readonly motes: readonly Mote[];
  readonly streaks: readonly Streak[];
  readonly land: readonly SurfaceShape[];
  readonly clouds: readonly SurfaceShape[];
}

/** The share of ordinary stars that twinkle (0123: about a quarter). */
export const TWINKLE_SHARE = 0.25;
export const MOTE_COUNT = 42;
export const STREAK_COUNT = 3;

/**
 * The moving layers for a seed and its stars. Seeded apart from the stars, so they never change, and
 * each layer from its own stream, so changing one layer never reshuffles another.
 */
export function motion(seed: Seed, stars: readonly Star[]): Motion {
  const layer = (name: string) => createRng(childSeed(childSeed(seed, 'motion'), name));
  const rng = layer('twinkles');
  const twinkles: Twinkle[] = [];
  const glints: Twinkle[] = [];
  stars.forEach((star, index) => {
    if (star.glint) {
      glints.push(cycle(rng, index, 6, 12, 0.35, 0.6));
    } else if (rng.chance(TWINKLE_SHARE)) {
      twinkles.push(cycle(rng, index, 3, 9, 0.2, 0.5));
    }
  });
  return {
    twinkles,
    glints,
    motes: motes(layer('motes')),
    streaks: streaks(layer('streaks')),
    land: landShapes(layer('land')),
    clouds: cloudShapes(layer('clouds')),
  };
}

function cycle(rng: Rng, index: number, min: number, max: number, low: number, high: number) {
  const period = round(rng.range(min, max));
  return { index, period, delay: -round(rng.range(0, period)), low: round(rng.range(low, high)) };
}

/** Where the dust streams from: behind the emblem, so the dark pool hides each mote's start. */
export const DUST_CENTER = { x: FIELD_SIZE / 2, y: 430 } as const;
/** Motes start this close to the center, and end this far out: past the field's farthest corner. */
const MOTE_NEAR: readonly [number, number] = [30, 90];
const MOTE_FAR = 820;

/** Directions spread evenly around the circle with seeded jitter, so no quarter is ever empty. */
function motes(rng: Rng): Mote[] {
  return Array.from({ length: MOTE_COUNT }, (_, i) => {
    const angle = ((i + rng.range(0.1, 0.9)) / MOTE_COUNT) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const near = rng.range(...MOTE_NEAR);
    // Where it rests when nothing moves: somewhere out along its path.
    const rest = rng.range(140, 640);
    const duration = round(rng.range(40, 90));
    return {
      x: round(DUST_CENTER.x + dx * rest),
      y: round(DUST_CENTER.y + dy * rest),
      r: round(rng.range(0.5, 1.4)),
      opacity: round(rng.range(0.15, 0.45)),
      from: { x: round(dx * (near - rest)), y: round(dy * (near - rest)) },
      to: { x: round(dx * (MOTE_FAR - rest)), y: round(dy * (MOTE_FAR - rest)) },
      duration,
      delay: -round(rng.range(0, duration)),
    };
  });
}

function streaks(rng: Rng): Streak[] {
  return Array.from({ length: STREAK_COUNT }, (_, i) => streak(rng, i));
}

/** Long, unequal cycles so the streaks rarely line up: about one every 20 seconds between them. */
const STREAK_PERIODS = [41, 59, 73] as const;

function streak(rng: Rng, i: number): Streak {
  const head = { x: rng.range(250, 950), y: rng.range(60, 520) };
  // Falling to the lower left, between 20 and 50 degrees below the horizontal.
  const angle = (rng.range(130, 160) * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const length = rng.range(80, 140);
  const distance = rng.range(220, 360);
  const period = STREAK_PERIODS[i % STREAK_PERIODS.length] ?? 59;
  return {
    head: { x: round(head.x), y: round(head.y) },
    tail: { x: round(head.x - dx * length), y: round(head.y - dy * length) },
    travel: { x: round(dx * distance), y: round(dy * distance) },
    period,
    delay: -round(rng.range(0, period)),
  };
}

/** The visible cap's top edge: surface shapes sit between it and the field's bottom. */
const CAP_TOP = PLANET.cy - PLANET.r;

/** How flat a shape looks at a height on the cap: thin near the limb, fuller toward the viewer. */
function flatten(y: number): number {
  const depth = Math.min(1, Math.max(0, (y - CAP_TOP) / (FIELD_SIZE - CAP_TOP)));
  return 0.14 + 0.26 * depth;
}

function landShapes(rng: Rng): SurfaceShape[] {
  const shapes: SurfaceShape[] = [];
  const continents = 5;
  const slot = SURFACE_PERIOD / continents;
  for (let i = 0; i < continents; i++) {
    const cx = i * slot + rng.range(0.15, 0.65) * slot;
    const cy = rng.range(CAP_TOP + 40, FIELD_SIZE - 25);
    const rx = rng.range(80, 170);
    shapes.push({ d: coast(rng, cx, cy, rx, rx * flatten(cy), 18, 0.32), opacity: 1 });
    // A lobe or two joined to it, so continents aren't single ovals.
    for (let j = rng.nextInt(1, 2); j > 0; j--) {
      const lx = cx + rng.range(-0.8, 0.8) * rx;
      const ly = clampY(cy + rng.range(-18, 18));
      const lr = rx * rng.range(0.35, 0.6);
      shapes.push({ d: coast(rng, lx, ly, lr, lr * flatten(ly), 14, 0.3), opacity: 1 });
    }
    // A few islands off its coast.
    for (let j = rng.nextInt(2, 4); j > 0; j--) {
      const ix = cx + rng.range(-1.7, 1.7) * rx;
      const iy = clampY(cy + rng.range(-45, 45));
      const ir = rng.range(8, 24);
      shapes.push({ d: coast(rng, ix, iy, ir, ir * flatten(iy) * 1.3, 9, 0.25), opacity: 1 });
    }
  }
  return shapes;
}

/** Clouds come in clumps of soft puffs, and the odd long band. */
function cloudShapes(rng: Rng): SurfaceShape[] {
  const shapes: SurfaceShape[] = [];
  for (let i = 0; i < 9; i++) {
    const cx = rng.range(0, SURFACE_PERIOD);
    const cy = rng.range(CAP_TOP + 25, FIELD_SIZE - 10);
    const band = rng.chance(0.3);
    const puffs = band ? 3 : rng.nextInt(3, 6);
    for (let j = 0; j < puffs; j++) {
      const px = cx + (band ? j * rng.range(70, 110) : rng.range(-60, 60));
      const py = clampY(cy + rng.range(-10, 10));
      const rx = band ? rng.range(90, 150) : rng.range(28, 70);
      shapes.push({
        d: coast(rng, px, py, rx, Math.max(4, rx * flatten(py) * (band ? 0.35 : 0.9)), 10, 0.2),
        opacity: round(rng.range(0.14, 0.32)),
      });
    }
  }
  return shapes;
}

function clampY(y: number): number {
  return Math.min(FIELD_SIZE - 5, Math.max(CAP_TOP + 20, y));
}

/**
 * A closed, smooth, irregular shape around (cx, cy). The radius wobbles with two slow waves plus a
 * little noise per point, which reads as a coastline rather than an oval; the points are joined by
 * Catmull-Rom curves converted to cubic Béziers.
 */
function coast(
  rng: Rng,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  points: number,
  jitter: number,
): string {
  const wave2 = { a: rng.range(0.1, 0.25), phase: rng.range(0, Math.PI * 2) };
  const wave3 = { a: rng.range(0.05, 0.18), phase: rng.range(0, Math.PI * 2) };
  const ring = Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2;
    const scale =
      1 +
      wave2.a * Math.sin(2 * angle + wave2.phase) +
      wave3.a * Math.sin(3 * angle + wave3.phase) +
      rng.range(-jitter, jitter) * 0.5;
    return { x: cx + Math.cos(angle) * rx * scale, y: cy + Math.sin(angle) * ry * scale };
  });
  const at = (i: number) => ring[(i + points) % points] ?? { x: cx, y: cy };
  const start = at(0);
  let d = `M${round(start.x)} ${round(start.y)}`;
  for (let i = 0; i < points; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(p2.x)} ${round(p2.y)}`;
  }
  return `${d}Z`;
}

/** Roughly normal in [-1.5, 1.5): the sum of three uniforms, centered. */
function bell(rng: Rng): number {
  return rng.nextFloat() + rng.nextFloat() + rng.nextFloat() - 1.5;
}

function clamp(value: number): number {
  return Math.min(FIELD_SIZE, Math.max(0, value));
}

/** Two decimals keep the markup small; nothing here needs more. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
