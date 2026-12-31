// The starting manifest (AR-0163; 0047, 0048, 0049): every vessel arrives with a seeded kit of the
// same total value; only the mix varies. Some ships are rich in food and short on NT-7, others the
// reverse, and no start is strictly better (0047 77d).
//
// How a kit is rolled, from the Commander's seed:
// 1. NT-8 and NT-9 come from the Nutrillium stock's own roll (`nutrillium.starting`, AR-0146).
// 2. Medpacs, A.R.I. Credits and the structural stock and spare components are rolled in range.
// 3. Food and NT-7 split what's left of the fixed total value: food is rolled inside the years
//    that leave NT-7 in its own range, and NT-7 takes the rest.
// 4. Amounts are kept to two decimals; the credits absorb the rounding, so every kit's value is
//    the same to a hundredth of a credit.
//
// The fixed total is every range's middle, so it moves with the tuning. The lowest food roll is
// the food guarantee (0048): it covers the opening arc for the awake crew with no hunting.

import { GENERATORS } from '../generators/index.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { loadCargo } from '../materials/index.js';
import {
  nutrilliumOf,
  startingStock,
  withNutrillium,
  NUTRILLIUM_PART_ID,
} from '../nutrillium/index.js';
import type { Rng } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import type { CommanderStores } from './stores-schema.js';

/** The starting part's ID; also names its random stream (AR-0092). */
export const MANIFEST_PART_ID = 'manifest';

/** What a vessel arrives with (0047). */
export interface Manifest {
  /** Awake crew and passengers in cryostasis. */
  readonly crew: number;
  readonly passengers: number;
  /** kg of food in the ship stores. */
  readonly food: number;
  /** kg of NT-7, NT-8 and NT-9. */
  readonly nt7: number;
  readonly nt8: number;
  readonly nt9: number;
  readonly medpacs: number;
  readonly credits: number;
  /** kg in each tank (the same for every kit). */
  readonly tanks: { readonly water: number; readonly oxygen: number; readonly nitrogen: number };
  /** kg of structural stock and spare components in the cargo hold, by material. */
  readonly cargo: Readonly<Record<string, number>>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const mid = ([low, high]: readonly [number, number]) => (low + high) / 2;

/** The vessel's awake crew at the start (0047 77a): the starting departments' crew. */
export function startingCrewTotal(): number {
  return Object.values(tuning.departments.startingCrew.value).reduce((sum, n) => sum + n, 0);
}

/** kg of food the awake crew eats in a game year. */
export function crewFoodPerYear(): number {
  return startingCrewTotal() * tuning.survival.foodPerPerson.value;
}

/** kg of NT-7 that keeps every starting passenger in cryostasis for a game year. */
export function cryoNt7PerYear(): number {
  return tuning.survival.passengers.value * tuning.survival.cryoBurn.value;
}

function value(item: string): number {
  const v = tuning.survival.values.value[item];
  if (v === undefined) throw new Error(`The starting manifest has no value for "${item}".`);
  return v;
}

/** A kit's total value in A.R.I. Credits (0047 77d). */
export function manifestValue(m: Manifest): number {
  const cargo = Object.entries(m.cargo).reduce((sum, [id, kg]) => sum + kg * value(id), 0);
  return (
    m.food * value('food') +
    m.nt7 * value('nt-7') +
    m.nt8 * value('nt-8') +
    m.nt9 * value('nt-9') +
    m.medpacs * value('medpac') +
    m.credits * value('credit') +
    cargo
  );
}

/** The fixed total value of every kit: each range's middle. */
export function manifestTotal(): number {
  const { foodYears, nt7Years, medpacs, credits, cargo } = tuning.survival.manifest.value;
  const nt = tuning.nutrillium.starting.value;
  return (
    mid(foodYears) * crewFoodPerYear() * value('food') +
    mid(nt7Years) * cryoNt7PerYear() * value('nt-7') +
    mid(nt['nt-8']) * value('nt-8') +
    mid(nt['nt-9']) * value('nt-9') +
    mid(medpacs) * value('medpac') +
    mid(credits) * value('credit') +
    Object.entries(cargo).reduce((sum, [id, range]) => sum + mid(range) * value(id), 0)
  );
}

/**
 * The game years of food a kit can hold once the other rolls leave `budget` credits of value for
 * food and NT-7 together: the years that keep both in range. Throws if none do (a tuning error;
 * a test checks the worst cases).
 */
export function foodYearsFor(budget: number): readonly [number, number] {
  const { foodYears, nt7Years } = tuning.survival.manifest.value;
  const perFoodYear = crewFoodPerYear() * value('food');
  const perNt7Year = cryoNt7PerYear() * value('nt-7');
  const low = Math.max(foodYears[0], (budget - nt7Years[1] * perNt7Year) / perFoodYear);
  const high = Math.min(foodYears[1], (budget - nt7Years[0] * perNt7Year) / perFoodYear);
  if (!(low <= high + 1e-9)) {
    throw new Error(`No food and NT-7 split fits a budget of ${String(budget)} credits.`);
  }
  return [low, Math.max(low, high)];
}

/**
 * Rolls a kit. `nt` is the Nutrillium stock's starting roll; `rng` is the manifest's own stream.
 */
export function rollManifest(
  nt: { readonly nt8: number; readonly nt9: number },
  rng: Rng,
): Manifest {
  const ranges = tuning.survival.manifest.value;
  const medpacs = rng.nextInt(ranges.medpacs[0], ranges.medpacs[1]);
  const rolledCredits = round2(rng.range(ranges.credits[0], ranges.credits[1]));
  const cargo: Record<string, number> = {};
  for (const [id, [low, high]] of Object.entries(ranges.cargo)) {
    cargo[id] = round2(rng.range(low, high));
  }
  const fixed: Manifest = {
    crew: startingCrewTotal(),
    passengers: tuning.survival.passengers.value,
    food: 0,
    nt7: 0,
    nt8: nt.nt8,
    nt9: nt.nt9,
    medpacs,
    credits: rolledCredits,
    tanks: { ...tuning.survival.tanks.value },
    cargo,
  };
  const budget = manifestTotal() - manifestValue(fixed);
  const [low, high] = foodYearsFor(budget);
  const food = round2(rng.range(low, high) * crewFoodPerYear());
  const nt7 = round2((budget - food * value('food')) / value('nt-7'));
  const unbalanced = { ...fixed, food, nt7 };
  const credits = round2(
    rolledCredits + (manifestTotal() - manifestValue(unbalanced)) / value('credit'),
  );
  return { ...unbalanced, credits };
}

/** A starting part's random stream for a Commander, as adding them derives it (AR-0092). */
function partRng(state: GalaxyState, commanderId: CommanderId, partId: string): Rng {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { seeds, rng } = found.generator;
  return rng(seeds.child(seeds.stream(state.seed, 'commander', commanderId), partId));
}

/** The Commander's starting manifest, rolled again from their seed (the manifest view shows it). */
export function startingManifest(state: GalaxyState, commanderId: CommanderId): Manifest {
  const nt = startingStock(partRng(state, commanderId, NUTRILLIUM_PART_ID));
  return rollManifest(
    { nt8: nt['nt-8'] ?? 0, nt9: nt['nt-9'] ?? 0 },
    partRng(state, commanderId, MANIFEST_PART_ID),
  );
}

/** The ship stores a kit starts with, settled at `at`. */
export function startingStores(m: Manifest, at: number): CommanderStores {
  return {
    food: m.food,
    ...m.tanks,
    medpacs: m.medpacs,
    credits: m.credits,
    asOf: at,
    rationing: false,
  };
}

/**
 * A Commander's stored ship stores. Commanders who joined before ship stores were tracked have
 * their starting stores rolled from the same streams the starting part uses, as of when they
 * joined.
 */
export function storesOf(state: GalaxyState, commanderId: CommanderId): CommanderStores {
  const stored = state.stores[commanderId];
  if (stored !== undefined) return stored;
  const joinedAt = state.commanders[commanderId]?.joinedAt ?? state.createdAt;
  return startingStores(startingManifest(state, commanderId), joinedAt);
}

/** The state with the Commander's ship stores replaced. */
export function withStores(
  state: GalaxyState,
  commanderId: CommanderId,
  stores: CommanderStores,
): GalaxyState {
  return { ...state, stores: { ...state.stores, [commanderId]: stores } };
}

/**
 * Puts a kit aboard: NT-7 joins the Nutrillium stock (which already holds the rolled NT-8 and
 * NT-9), the ship stores are filled, and the structural stock and spare components go in the hold.
 */
export function stowManifest(
  state: GalaxyState,
  commanderId: CommanderId,
  m: Manifest,
  at: number,
): GalaxyState {
  const n = nutrilliumOf(state, commanderId);
  let next = withNutrillium(state, commanderId, {
    ...n,
    stock: { ...n.stock, 'nt-7': round2((n.stock['nt-7'] ?? 0) + m.nt7) },
  });
  next = withStores(next, commanderId, startingStores(m, at));
  for (const [id, kg] of Object.entries(m.cargo)) {
    next = loadCargo(next, commanderId, id, kg).state;
  }
  return next;
}
