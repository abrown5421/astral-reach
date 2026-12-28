// The galaxy's shape (AR-0068, 0094 G1, G2): a flat disc with spiral arms, a dense core and voids,
// generated from the galaxy seed alone. Positions are 2D, in light-years from the galaxy center.
//
// Order matters and is part of the generator version: the disc, arms and core come first, then the
// 25 starting-region centers (from the shape alone), then the voids, placed clear of every start so
// no start sits in a void.
//
// Determinism: only seeded streams decide anything (CLAUDE.md rule 5). The math uses Math.sin, cos,
// exp, log and atan2, which V8 computes with its fdlibm port, the same on every platform for a
// given Node version; generation runs only in the API (rule 3), and fixtures round their numbers.

import type { Rng, Seed } from '../rng/index.js';
import type { SeedRules } from '../generators/index.js';
import { tuning } from '../tuning/index.js';

/** What a generation step needs from its generator version: the RNG and the seed rules. */
export interface GenerationTools {
  readonly rng: (seed: Seed) => Rng;
  readonly seeds: SeedRules;
}

/** A 2D position in light-years from the galaxy center (0094 G2). */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface SpiralArm {
  /** The arm's angle (radians) where it leaves the core. */
  readonly phase: number;
}

export interface Void {
  readonly center: Point;
  readonly radius: number;
}

/** The numbers galaxy-shape generation uses: version 1 reads them from tuning (Q115). */
export interface ShapeParams {
  readonly discRadius: number;
  readonly discRadiusVariation: number;
  readonly armCountMin: number;
  readonly armCountMax: number;
  readonly armTwistMin: number;
  readonly armTwistMax: number;
  readonly armWidth: number;
  readonly interArmDensity: number;
  readonly coreRadiusMin: number;
  readonly coreRadiusMax: number;
  readonly voidCountMin: number;
  readonly voidCountMax: number;
  readonly voidRadiusMin: number;
  readonly voidRadiusMax: number;
  readonly voidDepth: number;
  readonly sectorSize: number;
  readonly startMinSpacing: number;
  readonly startCoreClearance: number;
  readonly startRimLimit: number;
  readonly voidStartClearance: number;
  readonly subCellSize: number;
  readonly starsPerSubCellAtPeak: number;
  readonly minStarSpacing: number;
}

/** The shape numbers from the tuning module (Q115). */
export function shapeParamsFromTuning(): ShapeParams {
  const g = tuning.generation;
  return {
    discRadius: g.discRadius.value,
    discRadiusVariation: g.discRadiusVariation.value,
    armCountMin: g.armCountMin.value,
    armCountMax: g.armCountMax.value,
    armTwistMin: g.armTwistMin.value,
    armTwistMax: g.armTwistMax.value,
    armWidth: g.armWidth.value,
    interArmDensity: g.interArmDensity.value,
    coreRadiusMin: g.coreRadiusMin.value,
    coreRadiusMax: g.coreRadiusMax.value,
    voidCountMin: g.voidCountMin.value,
    voidCountMax: g.voidCountMax.value,
    voidRadiusMin: g.voidRadiusMin.value,
    voidRadiusMax: g.voidRadiusMax.value,
    voidDepth: g.voidDepth.value,
    sectorSize: g.sectorSize.value,
    startMinSpacing: g.startMinSpacing.value,
    startCoreClearance: g.startCoreClearance.value,
    startRimLimit: g.startRimLimit.value,
    voidStartClearance: g.voidStartClearance.value,
    subCellSize: g.subCellSize.value,
    starsPerSubCellAtPeak: g.starsPerSubCellAtPeak.value,
    minStarSpacing: g.minStarSpacing.value,
  };
}

/** One Starting Region per Commander a galaxy can hold (0007). */
export const STARTING_REGION_COUNT = 25;

/** A generated galaxy shape. Plain data: regenerated from the seed, never stored (rule 6). */
export interface GalaxyShape {
  readonly radius: number;
  readonly coreRadius: number;
  /** Radians an arm turns per e-fold of distance from the core. */
  readonly armTwist: number;
  readonly arms: readonly SpiralArm[];
  readonly voids: readonly Void[];
  /** The centers of the 25 starting regions. */
  readonly startCenters: readonly Point[];
  readonly params: ShapeParams;
}

/** A generation step that couldn't meet its guarantees: a tuning or programming error. */
export class GenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GenerationError';
  }
}

const TAU = Math.PI * 2;

/** Generates the galaxy's shape from its seed. Pure: the same seed and params give the same shape. */
export function generateGalaxyShape(
  galaxySeed: Seed,
  tools: GenerationTools,
  params: ShapeParams = shapeParamsFromTuning(),
): GalaxyShape {
  const disc = tools.rng(tools.seeds.stream(galaxySeed, 'shape', 'disc'));
  const radius = params.discRadius * (1 + disc.range(-1, 1) * params.discRadiusVariation);
  const coreRadius = radius * disc.range(params.coreRadiusMin, params.coreRadiusMax);
  const armCount = disc.nextInt(params.armCountMin, params.armCountMax);
  const armTwist = disc.range(params.armTwistMin, params.armTwistMax);
  const firstPhase = disc.range(0, TAU);
  const arms = Array.from({ length: armCount }, (_, k) => ({
    // Arms are evenly spaced, with a little seeded unevenness so they don't look stamped.
    phase: wrapAngle(firstPhase + (k * TAU) / armCount + disc.range(-0.15, 0.15)),
  }));
  const startCenters = placeStartCenters(galaxySeed, tools, params, radius, coreRadius);
  const voids = placeVoids(galaxySeed, tools, params, radius, coreRadius, startCenters);
  return { radius, coreRadius, armTwist, arms, voids, startCenters, params };
}

/** Spreads the starting-region centers across the disc: farthest-point picks, then relaxed apart. */
function placeStartCenters(
  galaxySeed: Seed,
  tools: GenerationTools,
  params: ShapeParams,
  radius: number,
  coreRadius: number,
): Point[] {
  const rMin = coreRadius * params.startCoreClearance;
  const rMax = radius * params.startRimLimit;
  if (rMin >= rMax) throw new GenerationError('The start annulus is empty: check Q115 numbers.');
  for (let attempt = 0; attempt < 8; attempt++) {
    const rng = tools.rng(tools.seeds.stream(galaxySeed, 'shape', `starts-${attempt}`));
    const candidates = Array.from({ length: 2000 }, () => annulusPoint(rng, rMin, rMax));
    const chosen: Point[] = [candidates[0] as Point];
    const nearest = candidates.map((c) => distance(c, chosen[0] as Point));
    while (chosen.length < STARTING_REGION_COUNT) {
      let best = 0;
      for (let i = 1; i < candidates.length; i++) {
        if ((nearest[i] as number) > (nearest[best] as number)) best = i;
      }
      const pick = candidates[best] as Point;
      chosen.push(pick);
      for (let i = 0; i < candidates.length; i++) {
        nearest[i] = Math.min(nearest[i] as number, distance(candidates[i] as Point, pick));
      }
    }
    const relaxed = relax(chosen, params.startMinSpacing * 1.15, rMin, rMax);
    const spread = spreadClosest(relaxed, candidates, params.startMinSpacing * 1.1);
    if (minSpacing(spread) >= params.startMinSpacing) return spread;
  }
  throw new GenerationError(
    `No layout of ${STARTING_REGION_COUNT} starts kept ${params.startMinSpacing} ly apart: check Q115 numbers.`,
  );
}

/** Pushes points apart until no two are closer than `target`, keeping them inside the annulus. */
function relax(points: readonly Point[], target: number, rMin: number, rMax: number): Point[] {
  let current = points.map((p) => ({ x: p.x, y: p.y }));
  const iterations = 300;
  for (let iteration = 0; iteration < iterations; iteration++) {
    // The step shrinks as the layout settles, so points stop jittering against each other.
    const step = 0.3 * (1 - iteration / iterations) + 0.02;
    const next = current.map((p, i) => {
      let dx = 0;
      let dy = 0;
      current.forEach((q, j) => {
        if (i === j) return;
        const d = distance(p, q);
        if (d >= target || d === 0) return;
        const push = ((target - d) / d) * step;
        dx += (p.x - q.x) * push;
        dy += (p.y - q.y) * push;
      });
      return clampToAnnulus({ x: p.x + dx, y: p.y + dy }, rMin, rMax);
    });
    current = next;
  }
  return current;
}

/**
 * Local search: while the closest pair is nearer than `goal`, move one of them to the candidate
 * spot farthest from every other point, if that's better. The smallest spacing never shrinks.
 */
function spreadClosest(
  points: readonly Point[],
  candidates: readonly Point[],
  goal: number,
): Point[] {
  const current = points.map((p) => ({ x: p.x, y: p.y }));
  for (let iteration = 0; iteration < 200; iteration++) {
    let pairI = 0;
    let pairJ = 1;
    let closest = Infinity;
    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const d = distance(current[i] as Point, current[j] as Point);
        if (d < closest) {
          closest = d;
          pairI = i;
          pairJ = j;
        }
      }
    }
    if (closest >= goal) break;
    let moved = false;
    for (const index of [pairI, pairJ]) {
      let bestSpot: Point | undefined;
      let bestDistance = closest;
      for (const spot of candidates) {
        let nearest = Infinity;
        for (let k = 0; k < current.length && nearest > bestDistance; k++) {
          if (k !== index) nearest = Math.min(nearest, distance(spot, current[k] as Point));
        }
        if (nearest > bestDistance) {
          bestDistance = nearest;
          bestSpot = spot;
        }
      }
      if (bestSpot !== undefined) {
        current[index] = { x: bestSpot.x, y: bestSpot.y };
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return current;
}

/** Places the voids away from the core and clear of every starting-region center. */
function placeVoids(
  galaxySeed: Seed,
  tools: GenerationTools,
  params: ShapeParams,
  radius: number,
  coreRadius: number,
  starts: readonly Point[],
): Void[] {
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'shape', 'voids'));
  const count = rng.nextInt(params.voidCountMin, params.voidCountMax);
  const voids: Void[] = [];
  for (let tries = 0; voids.length < count && tries < 400; tries++) {
    const voidRadius = rng.range(params.voidRadiusMin, params.voidRadiusMax);
    const center = annulusPoint(rng, coreRadius * 2 + voidRadius, radius * 0.92);
    const clear = starts.every(
      (s) => distance(s, center) >= voidRadius + params.voidStartClearance,
    );
    const apart = voids.every((v) => distance(v.center, center) >= v.radius + voidRadius);
    if (clear && apart) voids.push({ center, radius: voidRadius });
  }
  return voids;
}

/** Relative star density at a point, from 0 (no stars) to 1 (the core). Zero outside the disc. */
export function starDensity(shape: GalaxyShape, point: Point): number {
  const r = Math.hypot(point.x, point.y);
  if (r >= shape.radius) return 0;
  const p = shape.params;
  const core = Math.exp(-((r / shape.coreRadius) ** 2));
  const arm = armStrength(shape, point, r);
  const base = p.interArmDensity + (1 - p.interArmDensity) * arm;
  // Stars thin out toward the rim, and fade to nothing over the outer 15%.
  const radial = 0.55 + 0.45 * (1 - r / shape.radius);
  const rim = smoothstep(shape.radius, shape.radius * 0.85, r);
  let value = Math.max(core, base * radial) * rim;
  for (const v of shape.voids) {
    const t = distance(point, v.center) / v.radius;
    if (t < 1) value *= 1 - p.voidDepth * (1 - smoothstep(0.55, 1, t));
  }
  return Math.min(1, Math.max(0, value));
}

/** How close a point is to an arm's center line: 1 on it, falling off across the arm's width. */
function armStrength(shape: GalaxyShape, point: Point, r: number): number {
  if (shape.arms.length === 0) return 0;
  const angle = Math.atan2(point.y, point.x);
  const wind = shape.armTwist * Math.log(Math.max(r, shape.coreRadius) / shape.coreRadius);
  let best = 0;
  for (const arm of shape.arms) {
    const across = Math.abs(wrapAngle(angle - (arm.phase + wind))) * r;
    best = Math.max(best, Math.exp(-((across / shape.params.armWidth) ** 2)));
  }
  return best;
}

/** The distance from a point to the nearest starting-region center (rarity zones, Station spacing). */
export function distanceToNearestStart(shape: GalaxyShape, point: Point): number {
  let best = Infinity;
  for (const center of shape.startCenters) best = Math.min(best, distance(point, center));
  return best;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The smallest distance between any two of the points (Infinity for fewer than two). */
export function minSpacing(points: readonly Point[]): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      best = Math.min(best, distance(points[i] as Point, points[j] as Point));
    }
  }
  return best;
}

/** A point drawn evenly by area from the ring between two radii. */
function annulusPoint(rng: Rng, rMin: number, rMax: number): Point {
  const r = Math.sqrt(rng.range(rMin * rMin, rMax * rMax));
  const a = rng.range(0, TAU);
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function clampToAnnulus(point: Point, rMin: number, rMax: number): Point {
  const r = Math.hypot(point.x, point.y);
  if (r === 0) return { x: rMin, y: 0 };
  const target = Math.min(rMax, Math.max(rMin, r));
  return { x: (point.x / r) * target, y: (point.y / r) * target };
}

/** An angle wrapped into [-π, π). */
function wrapAngle(angle: number): number {
  const a = (((angle + Math.PI) % TAU) + TAU) % TAU;
  return a - Math.PI;
}

/** 0 at `edge0`, 1 at `edge1`, smooth between (edges may be in either order). */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
