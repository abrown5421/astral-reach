// Regrowth (AR-0156; 0073): deposits are a renewable flow, limited by rate.
//
// What regrows is the accessible face (75a): new seams for minerals, real replenishment for
// volatiles, growth for living things, each invented material by its own physics, and Nutrillium
// ore for reasons nobody knows. A face recovers along a logistic curve (75c): fastest when partly
// full, slowest when stripped bare, and slower still for living things, which collapse when
// harvested too hard. A face stripped to nothing still recovers from a small seed share.
//
// The full regrowth time is set by rarity and adjusted by category (75d): volatiles faster,
// minerals slower. Relic Alloy never returns.
//
// Regrowth floors (75h, rule 11): in an arrival system, every deposit of a guaranteed material
// (the jump drive repair's needs and the worst-case Nutrillium ore, 0056, 0088, 0062) regrows to at
// least its floor within a real day, however hard anyone strips it.
//
// It's all closed-form from the last extraction (the only stored state), so it comes out the same
// however time is advanced.

import type { GalaxyState } from '../galaxy/index.js';
import { arrivalFloors } from '../space/index.js';
import { galaxyOf, systemById } from '../survey/index.js';
import { toGameDuration, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { material } from './catalog.js';
import type { DepositSite } from './faces.js';

/** How full a face counts as recovered (its full regrowth time reaches this share). */
const RECOVERED = 0.99;

interface Curve {
  /** The face when full (kg). */
  readonly full: number;
  /** Game time from bare to recovered; Infinity for never. */
  readonly time: number;
  /** The share of the full face a bare face regrows from. */
  readonly seed: number;
}

/** The game time a material's face takes from bare to recovered (Infinity for never). */
export function fullRegrowthTime(materialId: string): number {
  const r = tuning.regrowth;
  if (materialId === 'relic-alloy') return Infinity;
  const m = material(materialId);
  const rarity = m.rarity === null || m.rarity === 'varies' ? 'uncommon' : m.rarity;
  const base = r.fullTime.value[rarity];
  const byCategory = r.byCategory.value;
  const factor =
    m.category === 'volatiles-and-gases'
      ? byCategory.volatiles
      : m.category === 'biological'
        ? byCategory.biological
        : m.category === 'nutrillium'
          ? byCategory.nutrillium
          : m.category === 'invented'
            ? (r.invented.value[materialId as keyof typeof r.invented.value] ?? 1)
            : byCategory.minerals;
  return base * factor;
}

function curveOf(site: DepositSite, full: number): Curve {
  const id = site.deposit.material;
  const seeds = tuning.regrowth.seed.value;
  return {
    full,
    time: fullRegrowthTime(id),
    seed: material(id).category === 'biological' ? seeds.biological : seeds.default,
  };
}

/** The logistic rate that takes a bare face to recovered in the curve's time. */
function rate(c: Curve): number {
  const k = 1 + c.seed;
  const y0 = c.seed;
  const y1 = RECOVERED + c.seed;
  return Math.log((y1 * (k - y0)) / (y0 * (k - y1))) / c.time;
}

/** The face `t` game ms after it was at `kg` (logistic in the face plus its seed share). */
function along(c: Curve, kg: number, t: number): number {
  if (t <= 0 || kg >= c.full || !Number.isFinite(c.time)) return Math.min(c.full, kg);
  const k = 1 + c.seed;
  const y0 = kg / c.full + c.seed;
  const y = k / (1 + ((k - y0) / y0) * Math.exp(-rate(c) * t));
  return Math.min(c.full, (y - c.seed) * c.full);
}

/** The regrowth floor of a deposit (kg): only guaranteed materials in arrival systems have one. */
export function regrowthFloor(state: GalaxyState, site: DepositSite, full: number): number {
  const floor = arrivalFloors().get(site.deposit.material);
  if (floor === undefined) return 0;
  const galaxy = galaxyOf(state);
  const system = systemById(galaxy, site.systemId);
  if (system === undefined || !galaxy.isArrival(system)) return 0;
  return Math.min(full, floor);
}

/** The face at `at`, regrown from `kg` at `asOf` (kg). */
export function regrownFace(
  state: GalaxyState,
  site: DepositSite,
  full: number,
  kg: number,
  asOf: number,
  at: number,
): number {
  const t = toGameDuration(Math.max(0, at - asOf));
  const grown = along(curveOf(site, full), kg, t);
  const floor = regrowthFloor(state, site, full);
  if (kg >= floor) return grown;
  const toFloor = Math.min(floor, kg + (floor * t) / tuning.regrowth.floorTime.value);
  return Math.max(grown, toFloor);
}

/** How long a face at `kg` takes to recover (game time), or null if it never does. */
export function recoveryTime(site: DepositSite, full: number, kg: number): GameDuration | null {
  const c = curveOf(site, full);
  if (!Number.isFinite(c.time)) return null;
  if (kg >= RECOVERED * full) return 0 as GameDuration;
  const k = 1 + c.seed;
  const y0 = kg / full + c.seed;
  const y1 = RECOVERED + c.seed;
  return Math.round(Math.log((y1 * (k - y0)) / (y0 * (k - y1))) / rate(c)) as GameDuration;
}
