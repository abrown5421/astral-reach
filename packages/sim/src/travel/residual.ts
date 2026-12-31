// Residual ore (AR-0151; 0022, 0062 92d, 0060): the stranding safety net.
//
// Every system holds a little Nutrillium ore that's always there: the same floor in every system,
// sized for the worst case, residual-grade ore through A.R.I.'s crude NT-9 protocol, about 180 kg
// of ore for one 0.5 kg jump. Taking it is a public change to the system (anyone there shares it),
// and it regrows to its floor in about 1–2 real days.
//
// Until mining and refining (E15) arrive, `refine-residual-ore` is the crude protocol's way out:
// Mining and Refining works up to one batch of the system's residual ore into NT-9 over real days.
// It runs with any crew (with none, the head still runs one slot at the slowest pace, 0062 92a).

import { z } from 'zod';
import { taskKind, type TaskInputKind, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { addNutrillium } from '../nutrillium/index.js';
import { toGameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import type { ResidualOre } from './residual-schema.js';
import { underWay, vesselOf } from './vessel.js';

export const RESIDUAL_ORE_INPUT_KIND = 'residual-ore';
export const REFINE_RESIDUAL_ORE = 'refine-residual-ore';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The residual ore in a system at a time: the floor, less what was taken, regrowing to it. */
export function residualOreAt(state: GalaxyState, systemId: string, at: number): number {
  const floor = tuning.residualOre.floor.value;
  const regrowth = tuning.residualOre.regrowth.value;
  if (!Object.hasOwn(state.residualOre, systemId)) return floor;
  const stored = state.residualOre[systemId] as ResidualOre;
  const regrown = (floor * toGameDuration(Math.max(0, at - stored.asOf))) / regrowth;
  return Math.min(floor, stored.kg + regrown);
}

function withResidualOre(
  state: GalaxyState,
  systemId: string,
  kg: number,
  at: number,
): GalaxyState {
  const floor = tuning.residualOre.floor.value;
  // Back at the floor, there's nothing to remember.
  const rest = Object.fromEntries(
    Object.entries(state.residualOre).filter(([id]) => id !== systemId),
  );
  const residualOre =
    kg >= floor ? rest : { ...rest, [systemId]: { kg: round3(Math.max(0, kg)), asOf: at } };
  return { ...state, residualOre };
}

/** Residual ore as a task input: its ID is the system's. Given back (to the floor) on cancel. */
export const RESIDUAL_ORE_INPUT: TaskInputKind = Object.freeze({
  available: (state: GalaxyState, _commanderId: string, systemId: string) =>
    residualOreAt(state, systemId, state.advancedTo),
  take: (state: GalaxyState, _commanderId: string, systemId: string, kg: number, now: number) =>
    withResidualOre(state, systemId, residualOreAt(state, systemId, now) - kg, now),
  give: (state: GalaxyState, _commanderId: string, systemId: string, kg: number, now: number) =>
    withResidualOre(state, systemId, residualOreAt(state, systemId, now) + kg, now),
  label: () => 'residual ore',
});

/** The NT-9 one batch of `ore` kg yields through A.R.I.'s crude protocol. */
export function crudeNt9(ore: number): number {
  const { orePerJump, jumpNt9 } = tuning.residualOre.crude.value;
  return round3((ore * jumpNt9) / orePerJump);
}

/** How much ore the next batch here would take now. */
export function residualBatch(state: GalaxyState, commanderId: string, at: number): number {
  const systemId = vesselOf(state, commanderId).systemId;
  return round3(
    Math.min(tuning.residualOre.crude.value.orePerJump, residualOreAt(state, systemId, at)),
  );
}

/** Why residual ore can't be refined now, or undefined if it can. */
export function residualProblem(state: GalaxyState, commanderId: string): string | undefined {
  if (underWay(state, commanderId) !== undefined) return 'The vessel is under way.';
  const { least } = tuning.residualOre.crude.value;
  if (residualBatch(state, commanderId, state.advancedTo) < least) {
    const floor = tuning.residualOre.floor.value;
    return `The residual ore here is spent; it regrows to ${String(floor)} kg in about 1–2 real days.`;
  }
  return undefined;
}

/** The `refine-residual-ore` task kind: A.R.I.'s crude NT-9 protocol on residual ore. */
export function refineResidualOreKind(): TaskKind {
  return taskKind({
    id: REFINE_RESIDUAL_ORE,
    name: 'Refine Residual Ore',
    lead: 'mining-and-refining',
    params: z.strictObject({}),
    baseDuration: () => tuning.residualOre.batchTime.value,
    inputs: (state, commanderId) => {
      const ore = residualBatch(state, commanderId, state.advancedTo);
      if (ore <= 0) return [];
      return [
        { kind: RESIDUAL_ORE_INPUT_KIND, id: vesselOf(state, commanderId).systemId, amount: ore },
      ];
    },
    check: (state, commanderId) => residualProblem(state, commanderId),
    complete: (state, commanderId, task, { now }) => {
      const ore = task.inputs
        .filter((i) => i.kind === RESIDUAL_ORE_INPUT_KIND)
        .reduce((sum, i) => sum + i.amount, 0);
      const nt9 = crudeNt9(ore);
      const added = addNutrillium(state, commanderId, 'nt-9', nt9, now);
      return { state: added.state, readouts: { ore: round3(ore), nt9 } };
    },
  });
}
