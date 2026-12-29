// Arrival guarantees (AR-0077, design rule 9, 0056, 0062, 0088): every arrival system holds what
// the jump drive repair and the NT-8 restock need, in amounts that cover the worst case.
//
// Deposits are generated as usual, then topped up deterministically: a short material first grows
// its largest reachable deposit; with none, a deposit is added at the first place (bodies nearest
// the star first, then regions in order) where the material's physics rule allows it. Top-ups
// never break physics: when no place in the system allows a guaranteed material, the system can't
// be an arrival system, and the starting region tries its next candidate (AR-0076).

import { tuning } from '../tuning/index.js';
import { allBodies } from './bodies.js';
import {
  generateSystemDeposits,
  NUTRILLIUM_ORE,
  type BodyDetail,
  type Deposit,
} from './deposits.js';
import { MATERIAL_RULES, type DepositPlace, type PlaceContext } from './materials.js';
import { distanceToNearestStart, type GalaxyShape, type GenerationTools } from './shape.js';
import type { ArrivalCheck } from './starts.js';
import type { SystemDetail } from './system-detail.js';

/** Guaranteed materials by material ID, in check order. */
export function arrivalFloors(): ReadonlyMap<string, number> {
  const f = tuning.generation.arrivalFloors.value;
  return new Map([
    ['water-ice', f.waterIce],
    ['bauxite', f.bauxite],
    ['copper-ore', f.copperOre],
    ['iron-ore', f.ironOre],
    ['silica-sand', f.silicaSand],
    ['regolith', f.regolith],
    [NUTRILLIUM_ORE, f.nutrilliumOre],
  ]);
}

export interface TopUp {
  readonly bodyId: string;
  readonly depositId: string;
  readonly material: string;
  /** `grown` raised an existing deposit; `added` placed a new one. */
  readonly kind: 'grown' | 'added';
  /** The deposit's amount before (0 when added) and after, in kg. */
  readonly from: number;
  readonly to: number;
}

export interface ArrivalDeposits {
  /** Every body's regions and deposits, top-ups included. */
  readonly bodies: ReadonlyMap<string, BodyDetail>;
  readonly topUps: readonly TopUp[];
  /** Guarantees no top-up could meet; empty for a fit arrival system. */
  readonly problems: readonly string[];
}

/** Reachable deposits: anything but a giant's Atmosphere Layers. */
const reachable = (d: Deposit) => d.place.kind !== 'layer';

/** The arrival system's deposits with the guarantees topped up. */
export function arrivalDeposits(
  tools: GenerationTools,
  detail: SystemDetail,
  distanceToStart: number,
): ArrivalDeposits {
  const generated = generateSystemDeposits(
    detail.seed,
    tools,
    detail.stars,
    detail.planets,
    detail.physics,
    distanceToStart,
  );
  const deposits = new Map(
    [...generated].map(([id, d]) => [id, { regions: d.regions, deposits: [...d.deposits] }]),
  );
  const topUps: TopUp[] = [];
  const problems: string[] = [];

  for (const [material, floor] of arrivalFloors()) {
    const all = [...deposits].flatMap(([bodyId, d]) =>
      d.deposits.filter((x) => x.material === material && reachable(x)).map((x) => ({ bodyId, x })),
    );
    const total = all.reduce((s, { x }) => s + x.amount, 0);
    if (total >= floor) continue;
    const shortfall = floor - total;

    // Grow the largest reachable deposit (for Nutrillium ore, the residual one is always here).
    const largest = all.reduce<(typeof all)[number] | null>(
      (best, d) => (best === null || d.x.amount > best.x.amount ? d : best),
      null,
    );
    if (largest !== null) {
      const list = deposits.get(largest.bodyId)?.deposits;
      const index = list?.indexOf(largest.x) ?? -1;
      if (list && index >= 0) {
        const to = largest.x.amount + shortfall;
        list[index] = { ...largest.x, amount: to };
        topUps.push({
          bodyId: largest.bodyId,
          depositId: largest.x.id,
          material,
          kind: 'grown',
          from: largest.x.amount,
          to,
        });
        continue;
      }
    }

    // Otherwise add one where physics allows it.
    const place = firstPlaceFor(material, detail, deposits);
    if (place === null) {
      problems.push(`no place in the system allows ${material}`);
      continue;
    }
    const list = deposits.get(place.bodyId)?.deposits;
    if (!list) continue;
    const deposit: Deposit = {
      id: `d${String(list.length + 1)}`,
      material,
      place: place.place,
      amount: shortfall,
      richness: 1,
      grade: null,
    };
    list.push(deposit);
    topUps.push({
      bodyId: place.bodyId,
      depositId: deposit.id,
      material,
      kind: 'added',
      from: 0,
      to: shortfall,
    });
  }

  return { bodies: deposits, topUps, problems };
}

function firstPlaceFor(
  material: string,
  detail: SystemDetail,
  bodies: ReadonlyMap<string, BodyDetail>,
): { bodyId: string; place: DepositPlace } | null {
  const rule = MATERIAL_RULES.find((r) => r.id === material);
  if (!rule) return null;
  for (const body of allBodies(detail.planets)) {
    const physics = detail.physics.get(body.id);
    const regions = bodies.get(body.id)?.regions;
    if (!physics || !regions) continue;
    const base = { stars: detail.stars, body, physics, layer: null };
    for (const region of regions.regions) {
      const place: DepositPlace = { kind: 'region', regionId: region.id };
      const ctx: PlaceContext = { ...base, region, place };
      if (rule.occurs(ctx)) return { bodyId: body.id, place };
    }
    if (body.type === 'asteroid-belt' || body.type === 'comet') {
      const place: DepositPlace = { kind: 'body' };
      if (rule.occurs({ ...base, region: null, place })) return { bodyId: body.id, place };
    }
  }
  return null;
}

/**
 * How far (kg) a sum of deposits may fall under a floor and still meet it: a grown deposit tops the
 * sum up to the floor exactly, but adding the amounts back up in floating point can land a few
 * units in the last place short (seed "solvable-2", region 21, AR-0080).
 */
const SUM_TOLERANCE = 1e-6;

/** Remaining shortfalls in an arrival system's deposits (none once topped up). For AR-0080. */
export function arrivalShortfalls(bodies: ReadonlyMap<string, BodyDetail>): string[] {
  const problems: string[] = [];
  for (const [material, floor] of arrivalFloors()) {
    const total = [...bodies.values()]
      .flatMap((d) => d.deposits)
      .filter((d) => d.material === material && reachable(d))
      .reduce((s, d) => s + d.amount, 0);
    if (total < floor - SUM_TOLERANCE)
      problems.push(`${material}: ${String(Math.round(total))} kg of ${String(floor)}`);
  }
  return problems;
}

/** The arrival guarantees as an acceptance check for `generateStartingRegions`. */
export function arrivalGuarantees(tools: GenerationTools, shape: GalaxyShape): ArrivalCheck {
  return ({ arrival }) =>
    arrivalDeposits(tools, arrival, distanceToNearestStart(shape, arrival.system.position))
      .problems;
}
