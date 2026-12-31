// Nutrillium stock in closed form (AR-0146; 0102 N2, 0060 40d).
//
// Containment holds the unstable behaviors from the bottom of the ladder up (NT-1 first, the
// fastest to decay), as much of each as fits. What's contained keeps; what's left over decays
// exponentially by its half-life. Contained amounts never change while time passes (only the
// uncontained part shrinks, and capacity only changes when a lining wears out), so between
// changes each behavior is simply
//
//   amount(t) = contained + uncontained × 2^(−Δt / half-life)
//
// and settling part-way gives the same result as reading at the end. Lining wear-out times split
// the span into pieces, each worked out the same way. Uncontained stock decayed below a gram is gone.

import { GENERATORS } from '../generators/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Rng } from '../rng/index.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  decays,
  NUTRILLIUM_IDS,
  UNSTABLE_IDS,
  type NutrilliumId,
  type UnstableId,
} from './behaviors.js';
import type { CommanderNutrillium } from './schema.js';

export type Stock = Readonly<Record<NutrilliumId, number>>;

export const NO_STOCK: Stock = Object.freeze(
  Object.fromEntries(NUTRILLIUM_IDS.map((id) => [id, 0])) as Record<NutrilliumId, number>,
);

/** The starting part's ID; also names its random stream (AR-0092). */
export const NUTRILLIUM_PART_ID = 'nutrillium';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The vessel's starting NT-8 and NT-9, rolled to two decimals (travel.md). */
export function startingStock(rng: Rng): Partial<Record<NutrilliumId, number>> {
  const { 'nt-8': burn, 'nt-9': fold } = tuning.nutrillium.starting.value;
  return {
    'nt-8': round2(rng.range(burn[0], burn[1])),
    'nt-9': round2(rng.range(fold[0], fold[1])),
  };
}

/** The starting part's random stream for a Commander, as adding them derives it (AR-0092). */
function startingRng(state: GalaxyState, commanderId: string): Rng {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { seeds, rng } = found.generator;
  return rng(seeds.child(seeds.stream(state.seed, 'commander', commanderId), NUTRILLIUM_PART_ID));
}

/** A Commander's Nutrillium as it starts (with the starting stock rolled), settled at `at`. */
export function startingNutrillium(rng: Rng, at: number): CommanderNutrillium {
  return { stock: startingStock(rng), asOf: at, linings: [], ventOrder: 'vent-overflow' };
}

/**
 * A Commander's stored Nutrillium. Commanders who joined before Nutrillium was tracked have their
 * starting stock rolled from the same stream the starting part uses, as of when they joined.
 */
export function nutrilliumOf(state: GalaxyState, commanderId: string): CommanderNutrillium {
  const stored = state.nutrillium[commanderId];
  if (stored !== undefined) return stored;
  const joinedAt = state.commanders[commanderId]?.joinedAt ?? state.createdAt;
  return startingNutrillium(startingRng(state, commanderId), joinedAt);
}

const full = (stock: CommanderNutrillium['stock']): Record<NutrilliumId, number> => ({
  ...NO_STOCK,
  ...stock,
});

/** Containment in kg at `at`: the vessel's, plus linings not yet worn out. */
export function capacityAt(n: CommanderNutrillium, at: number): number {
  return (
    tuning.nutrillium.containmentCapacity.value +
    n.linings.filter((l) => l.until > at).reduce((sum, l) => sum + l.capacity, 0)
  );
}

/** How much of each unstable behavior containment holds: the bottom of the ladder first. */
export function containedOf(stock: Stock, capacity: number): Record<UnstableId, number> {
  let room = capacity;
  const contained = {} as Record<UnstableId, number>;
  for (const id of UNSTABLE_IDS) {
    const held = Math.min(stock[id], Math.max(0, room));
    contained[id] = held;
    room -= held;
  }
  return contained;
}

function decayed(stock: Stock, capacity: number, ms: number): Stock {
  if (ms <= 0) return stock;
  const contained = containedOf(stock, capacity);
  const smallest = tuning.nutrillium.smallest.value;
  const halfLives = tuning.nutrillium.halfLives.value;
  const next = { ...stock };
  for (const id of UNSTABLE_IDS) {
    if (!decays(id)) continue;
    const outside = stock[id] - contained[id];
    if (outside <= 0) continue;
    const left = outside * 2 ** (-ms / toRealMs(halfLives[id]));
    next[id] = contained[id] + (left < smallest ? 0 : left);
  }
  return next;
}

/** Each behavior's stock at `at` (no earlier than when it was settled). */
export function stockAt(n: CommanderNutrillium, at: number): Stock {
  let stock: Stock = full(n.stock);
  let from = n.asOf;
  const breaks = n.linings
    .map((l) => l.until)
    .filter((t) => t > from && t < at)
    .sort((a, b) => a - b);
  for (const t of [...breaks, at]) {
    stock = decayed(stock, capacityAt(n, from), t - from);
    from = Math.max(from, t);
  }
  return stock;
}

/** The record settled at `at`: stock decayed to then, worn-out linings dropped. */
export function settle(n: CommanderNutrillium, at: number): CommanderNutrillium {
  const time = Math.max(at, n.asOf);
  const stock = stockAt(n, time);
  return {
    ...n,
    stock: Object.fromEntries(Object.entries(stock).filter(([, kg]) => kg > 0)),
    asOf: time,
    linings: n.linings.filter((l) => l.until > time),
  };
}

/** Uncontained stock of each unstable behavior at `at`, in kg. */
export function uncontainedAt(n: CommanderNutrillium, at: number): Record<UnstableId, number> {
  const stock = stockAt(n, at);
  const contained = containedOf(stock, capacityAt(n, at));
  const out = {} as Record<UnstableId, number>;
  for (const id of UNSTABLE_IDS) out[id] = stock[id] - contained[id];
  return out;
}

/** How much unstable stock sits beyond containment at `at`, in kg. */
export function excessAt(n: CommanderNutrillium, at: number): number {
  return Object.values(uncontainedAt(n, at)).reduce((sum, kg) => sum + kg, 0);
}

/** A behavior's stock now (the state's time). */
export function availableNutrillium(
  state: GalaxyState,
  commanderId: string,
  id: NutrilliumId,
  at: number = state.advancedTo,
): number {
  const n = nutrilliumOf(state, commanderId);
  return stockAt(n, Math.max(at, n.asOf))[id];
}

/** The state with the Commander's Nutrillium record replaced. */
export function withNutrillium(
  state: GalaxyState,
  commanderId: string,
  n: CommanderNutrillium,
): GalaxyState {
  return { ...state, nutrillium: { ...state.nutrillium, [commanderId]: n } };
}
