// Deposits (AR-0074, 0094 G4, 0022, 0060 40c): what can be collected on each body, from its seed.
//
// Physics decides which materials a place can hold (materials.ts); the Rarity Zone (distance from the
// nearest starting-region center) decides how likely and how rich they are. Every candidate draws the
// same numbers whatever its zone, so a farther zone only ever adds deposits, never moves them.
//
// Every system keeps one residual Nutrillium ore deposit (0022), on a body picked from the system's
// seed, sized for the stranding worst case (0062 92d). Depletion and regrowth are stored changes
// (E15); nothing here is stored.

import type { Rng, Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { allBodies, bodySeedFor, type Body, type PlanetarySystem } from './bodies.js';
import { MATERIAL_RULES, type DepositPlace, type PlaceContext, type Rarity } from './materials.js';
import type { BodyPhysics } from './physics.js';
import { generateBodyRegions, WATER_TERRAINS, type BodyRegions } from './regions.js';
import type { GenerationTools } from './shape.js';
import type { SystemStars } from './stellar.js';

export const RARITY_ZONES = ['start', 'near', 'far', 'remote'] as const;
export type RarityZone = (typeof RARITY_ZONES)[number];

export const ORE_GRADES = ['residual', 'poor', 'standard', 'rich'] as const;
export type OreGrade = (typeof ORE_GRADES)[number];

export const NUTRILLIUM_ORE = 'nutrillium-ore';

export interface Deposit {
  /** `d1`, `d2`, … within the body. */
  readonly id: string;
  /** A material ID from MATERIAL_RULES, or NUTRILLIUM_ORE. */
  readonly material: string;
  readonly place: DepositPlace;
  /** Kilograms it holds when full. */
  readonly amount: number;
  /** How rich it is compared with an average deposit (1). */
  readonly richness: number;
  /** Nutrillium ore only. */
  readonly grade: OreGrade | null;
}

export interface DepositInput {
  readonly stars: SystemStars;
  readonly system: PlanetarySystem;
  readonly body: Body;
  readonly physics: BodyPhysics;
  readonly regions: BodyRegions;
  /** Light-years from the nearest starting-region center (`distanceToNearestStart`). */
  readonly distanceToStart: number;
}

export function rarityZoneFor(distanceToStart: number): RarityZone {
  const [start, near, far] = tuning.generation.rarityZones.value;
  if (distanceToStart < start) return 'start';
  if (distanceToStart < near) return 'near';
  if (distanceToStart < far) return 'far';
  return 'remote';
}

const isGiant = (body: Body) => body.type === 'gas-giant' || body.type === 'ice-giant';

/** The body that holds the system's residual Nutrillium ore: never a giant. */
export function residualHostFor(
  systemSeed: Seed,
  tools: GenerationTools,
  system: PlanetarySystem,
): string {
  const candidates = allBodies(system).filter((b) => !isGiant(b));
  if (candidates.length === 0) throw new Error('a system has no body for residual ore');
  const rng = tools.rng(tools.seeds.stream(systemSeed, 'deposits', 'residual'));
  return rng.pick(candidates).id;
}

const placeKey = (place: DepositPlace): string =>
  place.kind === 'region' ? place.regionId : place.kind === 'layer' ? place.layerId : place.kind;

/** The deposits on one body. */
export function generateBodyDeposits(
  systemSeed: Seed,
  tools: GenerationTools,
  input: DepositInput,
): Deposit[] {
  const { body, physics, regions, stars } = input;
  if (physics.bodyId !== body.id || regions.bodyId !== body.id) {
    throw new Error('physics or regions belong to another body');
  }
  const zone = RARITY_ZONES.indexOf(rarityZoneFor(input.distanceToStart));
  const bodySeed = bodySeedFor(systemSeed, tools, body.id);
  const g = tuning.generation;
  const odds = g.rarityOdds.value;
  const oddsFor = (rarity: Rarity, special: boolean): number => {
    if (special) return odds.special;
    const byZone =
      rarity === 'common'
        ? odds.common
        : rarity === 'uncommon'
          ? odds.uncommon
          : rarity === 'rare'
            ? odds.rare
            : odds.veryRare;
    return byZone[zone] ?? 0;
  };
  const amountRange = (rarity: Rarity) => {
    const a = g.depositAmount.value;
    return rarity === 'common'
      ? a.common
      : rarity === 'uncommon'
        ? a.uncommon
        : rarity === 'rare'
          ? a.rare
          : a.veryRare;
  };
  const richness = g.richness.value;
  const zoneRichness = richness.byZone[zone] ?? 1;
  const nut = g.nutrillium.value;

  const places: { place: DepositPlace; ctx: PlaceContext; solid: boolean }[] = [];
  for (const region of regions.regions) {
    const place: DepositPlace = { kind: 'region', regionId: region.id };
    places.push({
      place,
      ctx: { stars, body, physics, region, layer: null, place },
      solid: !WATER_TERRAINS.has(region.terrain),
    });
  }
  for (const layer of regions.atmosphereLayers) {
    const place: DepositPlace = { kind: 'layer', layerId: layer.id };
    places.push({ place, ctx: { stars, body, physics, region: null, layer, place }, solid: false });
  }
  if (body.type === 'asteroid-belt' || body.type === 'comet') {
    const place: DepositPlace = { kind: 'body' };
    places.push({
      place,
      ctx: { stars, body, physics, region: null, layer: null, place },
      solid: true,
    });
  }
  if (physics.surface && physics.atmosphere.kind !== 'none') {
    const place: DepositPlace = { kind: 'atmosphere' };
    places.push({
      place,
      ctx: { stars, body, physics, region: null, layer: null, place },
      solid: false,
    });
  }

  const found: Omit<Deposit, 'id'>[] = [];
  for (const { place, ctx, solid } of places) {
    const rng = tools.rng(tools.seeds.stream(bodySeed, 'deposits', placeKey(place)));
    for (const rule of MATERIAL_RULES) {
      if (!rule.occurs(ctx)) continue;
      // Draw everything first, so the zone only changes which candidates pass.
      const roll = rng.nextFloat();
      const amountDraw = rng.nextFloat();
      const richDraw = rng.nextFloat();
      const chance = rule.id === 'regolith' ? 1 : oddsFor(rule.rarity, rule.special === true);
      if (roll >= chance) continue;
      const rich = lerp(richness.spread, richDraw) * zoneRichness;
      found.push({
        material: rule.id,
        place,
        amount: logLerp(amountRange(rule.rarity), amountDraw) * rich,
        richness: rich,
        grade: null,
      });
    }
    if (solid) {
      const roll = rng.nextFloat();
      const gradeDraw = rng.nextFloat();
      const amountDraw = rng.nextFloat();
      const richDraw = rng.nextFloat();
      if (roll < (nut.chance[zone] ?? 0)) {
        const grade = pickGrade(nut.grades[zone] ?? [1, 0, 0], gradeDraw);
        const rich = lerp(richness.spread, richDraw) * zoneRichness;
        found.push({
          material: NUTRILLIUM_ORE,
          place,
          amount: logLerp(nut.amount[grade], amountDraw) * rich,
          richness: rich,
          grade,
        });
      }
    }
  }

  if (residualHostFor(systemSeed, tools, input.system) === body.id) {
    const rng = tools.rng(tools.seeds.stream(bodySeed, 'deposits', 'residual'));
    found.push({
      material: NUTRILLIUM_ORE,
      place: residualPlace(rng, regions),
      amount: logLerp(nut.residual, rng.nextFloat()),
      richness: 1,
      grade: 'residual',
    });
  }

  return found.map((d, i) => ({ id: `d${String(i + 1)}`, ...d }));
}

export interface BodyDetail {
  readonly regions: BodyRegions;
  readonly deposits: readonly Deposit[];
}

/** Regions and deposits for every body in a system, by body ID. */
export function generateSystemDeposits(
  systemSeed: Seed,
  tools: GenerationTools,
  stars: SystemStars,
  system: PlanetarySystem,
  physics: ReadonlyMap<string, BodyPhysics>,
  distanceToStart: number,
): Map<string, BodyDetail> {
  const out = new Map<string, BodyDetail>();
  for (const body of allBodies(system)) {
    const p = physics.get(body.id);
    if (!p) throw new Error(`no physics for ${body.id}`);
    const regions = generateBodyRegions(systemSeed, tools, body, p);
    const deposits = generateBodyDeposits(systemSeed, tools, {
      stars,
      system,
      body,
      physics: p,
      regions,
      distanceToStart,
    });
    out.set(body.id, { regions, deposits });
  }
  return out;
}

/** Residual ore sits in a land region when the body has one, else on the body as a whole. */
function residualPlace(rng: Rng, regions: BodyRegions): DepositPlace {
  const land = regions.regions.filter((r) => !WATER_TERRAINS.has(r.terrain));
  if (land.length === 0) return { kind: 'body' };
  return { kind: 'region', regionId: rng.pick(land).id };
}

function pickGrade(
  weights: readonly [number, number, number],
  draw: number,
): Exclude<OreGrade, 'residual'> {
  const [poor, standard, rich] = weights;
  const total = poor + standard + rich;
  const x = draw * total;
  if (x < poor) return 'poor';
  if (x < poor + standard) return 'standard';
  return 'rich';
}

const lerp = ([min, max]: readonly [number, number], t: number) => min + (max - min) * t;
const logLerp = ([min, max]: readonly [number, number], t: number) =>
  Math.exp(Math.log(min) + (Math.log(max) - Math.log(min)) * t);
