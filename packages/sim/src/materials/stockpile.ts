// Stockpiles (AR-0154; 0038 67h–67i): materials are tied to places, and every place has a capacity.
// For now the one place is the vessel's cargo hold, whose capacity grows with the cargo tier from
// milestones (Survey, 49k). Gains that don't fit are refused; what a cancelled task gives back is
// always returned, even over capacity, so nothing is lost (rule 11), and nothing more fits until
// the hold is back under capacity.
//
// NT-1 to NT-9 aren't cargo: they're held in the Nutrillium stock and containment (AR-0146).

import type { GalaxyState } from '../galaxy/index.js';
import { cargoTier } from '../milestones/index.js';
import { tuning } from '../tuning/index.js';
import type { CommanderStockpiles, Stockpile } from './stockpile-schema.js';

/** Below this, an amount is float dust and is dropped (kg). */
const DUST = 1e-9;
const round = (kg: number) => Math.round(kg * 1e6) / 1e6;

const EMPTY: CommanderStockpiles = Object.freeze({ vessel: Object.freeze({}) });

/** A Commander's stockpiles (empty if they have no entry). */
export function stockpilesOf(state: GalaxyState, commanderId: string): CommanderStockpiles {
  return Object.hasOwn(state.stockpiles, commanderId)
    ? (state.stockpiles[commanderId] as CommanderStockpiles)
    : EMPTY;
}

/** What the vessel's cargo hold carries. */
export function cargoOf(state: GalaxyState, commanderId: string): Stockpile {
  return stockpilesOf(state, commanderId).vessel;
}

/** kg of one material in the vessel's cargo hold. */
export function cargoAmount(state: GalaxyState, commanderId: string, materialId: string): number {
  const cargo = cargoOf(state, commanderId);
  return Object.hasOwn(cargo, materialId) ? (cargo[materialId] as number) : 0;
}

/** How much the vessel's cargo hold can carry (kg), from the cargo tier (Q99). */
export function cargoCapacity(state: GalaxyState, commanderId: string): number {
  const byTier = tuning.materials.cargoCapacity.value;
  return byTier[Math.min(byTier.length, cargoTier(state, commanderId)) - 1] as number;
}

/** kg in the vessel's cargo hold. */
export function cargoUsed(state: GalaxyState, commanderId: string): number {
  return round(Object.values(cargoOf(state, commanderId)).reduce((sum, kg) => sum + kg, 0));
}

/** kg the vessel's cargo hold can still take (0 when full or over). */
export function cargoFree(state: GalaxyState, commanderId: string): number {
  return Math.max(0, round(cargoCapacity(state, commanderId) - cargoUsed(state, commanderId)));
}

function withCargo(state: GalaxyState, commanderId: string, cargo: Stockpile): GalaxyState {
  return {
    ...state,
    stockpiles: {
      ...state.stockpiles,
      [commanderId]: { ...stockpilesOf(state, commanderId), vessel: cargo },
    },
  };
}

function setAmount(
  state: GalaxyState,
  commanderId: string,
  materialId: string,
  kg: number,
): GalaxyState {
  const cargo = Object.fromEntries(
    Object.entries(cargoOf(state, commanderId)).filter(([id]) => id !== materialId),
  );
  const next = round(kg);
  return withCargo(state, commanderId, next > DUST ? { ...cargo, [materialId]: next } : cargo);
}

/**
 * Loads `kg` of a material into the vessel's cargo hold, as much as fits. `added` is what went in;
 * the rest stays where it came from (a deposit, a fabricator, …).
 */
export function loadCargo(
  state: GalaxyState,
  commanderId: string,
  materialId: string,
  kg: number,
): { readonly state: GalaxyState; readonly added: number } {
  if (!(kg >= 0)) throw new Error(`Can't load ${String(kg)} kg.`);
  const added = round(Math.min(kg, cargoFree(state, commanderId)));
  if (added <= DUST) return { state, added: 0 };
  return {
    state: setAmount(
      state,
      commanderId,
      materialId,
      cargoAmount(state, commanderId, materialId) + added,
    ),
    added,
  };
}

/** Gives back `kg` a task took (a refund), even over capacity. */
export function returnCargo(
  state: GalaxyState,
  commanderId: string,
  materialId: string,
  kg: number,
): GalaxyState {
  if (!(kg >= 0)) throw new Error(`Can't return ${String(kg)} kg.`);
  return setAmount(
    state,
    commanderId,
    materialId,
    cargoAmount(state, commanderId, materialId) + kg,
  );
}

/** Takes `kg` of a material from the vessel's cargo hold; throws if there isn't that much. */
export function takeCargo(
  state: GalaxyState,
  commanderId: string,
  materialId: string,
  kg: number,
): GalaxyState {
  const held = cargoAmount(state, commanderId, materialId);
  if (!(kg >= 0) || kg > held + DUST) {
    throw new Error(`Only ${String(held)} kg of ${materialId} aboard, not ${String(kg)}.`);
  }
  return setAmount(state, commanderId, materialId, held - kg);
}
