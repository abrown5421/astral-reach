// Changing a Commander's Nutrillium (AR-0146): every change settles the stock at its time first,
// so closed-form decay always runs from the last change, then restarts the incident watch if
// unstable stock now sits beyond containment. Refining (E15) adds byproducts through
// `addNutrillium`, where the vent order applies.

import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { isUnstable, type NutrilliumId } from './behaviors.js';
import { ensureIncidentWatch } from './incidents.js';
import type { CommanderNutrillium } from './schema.js';
import { capacityAt, nutrilliumOf, settle, stockAt, withNutrillium } from './stock.js';

/** Settles the record at `now`, applies `change`, stores it and checks the incident watch. */
export function changeNutrillium(
  state: GalaxyState,
  commanderId: string,
  now: number,
  change: (n: CommanderNutrillium) => CommanderNutrillium,
): GalaxyState {
  const settled = settle(nutrilliumOf(state, commanderId), now);
  const changed = change(settled);
  const stock = Object.fromEntries(
    Object.entries(changed.stock).filter(([, kg]) => kg >= tuning.nutrillium.smallest.value),
  );
  return ensureIncidentWatch(
    withNutrillium(state, commanderId, { ...changed, stock }),
    commanderId,
    now,
  );
}

const setTo = (n: CommanderNutrillium, id: NutrilliumId, kg: number): CommanderNutrillium => ({
  ...n,
  stock: { ...n.stock, [id]: Math.max(0, kg) },
});

/** Free containment at `now`, in kg. */
export function freeContainment(n: CommanderNutrillium, now: number): number {
  const stock = stockAt(n, now);
  const used = (['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-5', 'nt-6'] as const).reduce(
    (sum, id) => sum + stock[id],
    0,
  );
  return Math.max(0, capacityAt(n, now) - used);
}

/**
 * Adds stock. Byproducts of an unstable behavior follow the vent order: `vent-all` vents them,
 * `vent-overflow` vents what doesn't fit in containment. Returns how much was vented.
 */
export function addNutrillium(
  state: GalaxyState,
  commanderId: string,
  id: NutrilliumId,
  kg: number,
  now: number,
  options: { readonly byproduct?: boolean } = {},
): { readonly state: GalaxyState; readonly vented: number } {
  let vented = 0;
  const next = changeNutrillium(state, commanderId, now, (n) => {
    let kept = kg;
    if (options.byproduct === true && isUnstable(id)) {
      if (n.ventOrder === 'vent-all') kept = 0;
      else if (n.ventOrder === 'vent-overflow') kept = Math.min(kg, freeContainment(n, now));
    }
    vented = kg - kept;
    return setTo(n, id, (n.stock[id] ?? 0) + kept);
  });
  return { state: next, vented };
}

/** Takes stock (callers check there's enough first); never below zero. */
export function takeNutrillium(
  state: GalaxyState,
  commanderId: string,
  id: NutrilliumId,
  kg: number,
  now: number,
): GalaxyState {
  return changeNutrillium(state, commanderId, now, (n) => setTo(n, id, (n.stock[id] ?? 0) - kg));
}
