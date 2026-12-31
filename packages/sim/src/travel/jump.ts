// Jumps (AR-0150; 0017, 0101, 0056 38g, travel.md): a joint task, Telemetry plotting and Engineering
// executing, that takes the vessel to another star within the drive's range.
//
// A jump costs NT-9 from the jump table (A.R.I. Standard Navigation; a Route can only lower it,
// E22) and takes 1–3 real minutes, scaled by distance: the cost is NT-9, not waiting. The NT-9 is
// taken when the jump is plotted and given back in full if it's cancelled before it fires. Every
// damaged part must be repaired first (no partial jumps). The vessel arrives holding near the new
// system's stars, and the Commander knows the system: its stars and large planets (AR-0132).
//
// The preview shows what's left after and warns when it's less than any jump: only the system's
// residual ore would remain, a costly way back (stranding, AR-0151).

import { z } from 'zod';
import { taskKind, tasksOf, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { isUnlocked } from '../milestones/index.js';
import { availableNutrillium, NUTRILLIUM_INPUT_KIND } from '../nutrillium/index.js';
import { distance } from '../space/shape.js';
import {
  galaxyOf,
  knowledgeOf,
  LOCAL_STAR_CHART_UNLOCK,
  recordSystemVisit,
  systemById,
} from '../survey/index.js';
import { jumpDriveOf, jumpRange, UPGRADE_JUMP_DRIVE } from './drive.js';
import { cheapestJump, jumpTableCost, jumpTime } from './jump-table.js';

export { cheapestJump, jumpTableCost, jumpTime } from './jump-table.js';
import { STRANDED_EVENT, strandedOf } from './stranding.js';
import { AT_BODY_TASK_KINDS, JUMP, underWay, vesselOf, withVessel } from './vessel.js';

export const JumpParamsSchema = z.strictObject({ systemId: z.string().min(1) });

/** A jump between two systems. */
export interface JumpTrip {
  readonly from: string;
  readonly to: string;
  /** Light-years. */
  readonly ly: number;
  /** NT-9 at the jump table's price (A.R.I. Standard Navigation): the ceiling. */
  readonly table: number;
}

/** What later systems change about jumps. */
export interface JumpHooks {
  /** A Route's NT-9 for the jump (E22), if it has one: it can only lower the table's price. */
  readonly routeCost?: (
    state: GalaxyState,
    commanderId: string,
    trip: JumpTrip,
  ) => number | undefined;
  /** The chance something goes wrong (Route risk, Anchor stabilizer; E22). */
  readonly risk?: (state: GalaxyState, commanderId: string, trip: JumpTrip) => number;
}

/** A.R.I. Standard Navigation: the table's price and no risk. */
export const NO_JUMP_HOOKS: JumpHooks = Object.freeze({});

/** A jump the vessel could make, with its preview. */
export interface JumpPlan extends JumpTrip {
  readonly code: string;
  /** NT-9 for the jump: the table's price, or a Route's if lower. */
  readonly nt9: number;
  /** NT-9 left after it. */
  readonly left: number;
  /** The chance something goes wrong: 0 with A.R.I. Standard Navigation. */
  readonly risk: number;
  /** A warning when what's left is less than any jump, or null. */
  readonly warning: string | null;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The jump to a system, or why there's no such jump from here. */
export function jumpTo(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  now: number,
  hooks: JumpHooks = NO_JUMP_HOOKS,
): JumpPlan | string {
  const galaxy = galaxyOf(state);
  const from = vesselOf(state, commanderId).systemId;
  const here = systemById(galaxy, from);
  const there = systemById(galaxy, systemId);
  if (here === undefined || there === undefined) return 'There is no such star.';
  if (there.id === from) return 'The vessel is already in that system.';
  const code = galaxy.designations(there).code;
  const known =
    isUnlocked(state, commanderId, LOCAL_STAR_CHART_UNLOCK) ||
    Object.hasOwn(knowledgeOf(state, commanderId).systems, there.id);
  if (!known) return `Telemetry needs the local star chart to plot a jump to ${code}.`;
  const ly = distance(here.position, there.position);
  const { stage } = jumpDriveOf(state, commanderId);
  const range = jumpRange(state, commanderId);
  if (ly > range) {
    return `${code} is ${(Math.round(ly * 10) / 10).toFixed(1)} ly away; the drive reaches ${String(range)} ly at stage ${String(stage)}.`;
  }
  const trip: JumpTrip = { from, to: there.id, ly, table: jumpTableCost(ly) };
  const route = hooks.routeCost?.(state, commanderId, trip);
  const nt9 = route === undefined ? trip.table : Math.min(trip.table, Math.max(0, route));
  const left = round3(Math.max(0, availableNutrillium(state, commanderId, 'nt-9', now) - nt9));
  const warning =
    left < cheapestJump()
      ? `Only ${String(left)} kg NT-9 would be left, less than any jump: the vessel couldn't jump again until it mines and refines ore (every system has residual ore).`
      : null;
  return { ...trip, code, nt9, left, risk: hooks.risk?.(state, commanderId, trip) ?? 0, warning };
}

/** Why a jump can't start now, or undefined if it can. */
export function jumpProblem(
  state: GalaxyState,
  commanderId: string,
  plan: JumpPlan | string,
): string | undefined {
  if (typeof plan === 'string') return plan;
  if (jumpDriveOf(state, commanderId).damaged.length > 0) {
    return 'Repair the jump drive first: every damaged part must be fixed before a jump.';
  }
  const running = tasksOf(state, commanderId).running;
  if (underWay(state, commanderId) !== undefined) return 'The vessel is already under way.';
  if (running.some((t) => t.kind === UPGRADE_JUMP_DRIVE)) {
    return 'The jump drive is being upgraded.';
  }
  if (running.some((t) => AT_BODY_TASK_KINDS.includes(t.kind))) {
    return 'Finish or cancel the work at this body first.';
  }
  return undefined;
}

/** The `jump` task kind: Engineering leads (it executes), Telemetry supports (it plots). */
export function jumpKind(hooks: JumpHooks = NO_JUMP_HOOKS): TaskKind {
  const plan = (state: GalaxyState, commanderId: string, systemId: string) =>
    jumpTo(state, commanderId, systemId, state.advancedTo, hooks);
  return taskKind({
    id: JUMP,
    name: 'Jump',
    lead: 'engineering',
    support: 'telemetry',
    params: JumpParamsSchema,
    baseDuration: ({ systemId }, state, commanderId) => {
      const found = plan(state, commanderId, systemId);
      return jumpTime(typeof found === 'string' ? 0 : found.ly);
    },
    inputs: (state, commanderId, { systemId }) => {
      const found = plan(state, commanderId, systemId);
      if (typeof found === 'string' || found.nt9 <= 0) return [];
      return [{ kind: NUTRILLIUM_INPUT_KIND, id: 'nt-9', amount: found.nt9 }];
    },
    check: (state, commanderId, { systemId }) =>
      jumpProblem(state, commanderId, plan(state, commanderId, systemId)),
    complete: (state, commanderId, task, { now }) => {
      const { systemId } = task.params;
      const galaxy = galaxyOf(state);
      const from = vesselOf(state, commanderId).systemId;
      const here = systemById(galaxy, from);
      const there = systemById(galaxy, systemId);
      const ly =
        here === undefined || there === undefined ? 0 : distance(here.position, there.position);
      const nt9 = task.inputs
        .filter((i) => i.kind === NUTRILLIUM_INPUT_KIND && i.id === 'nt-9')
        .reduce((sum, i) => sum + i.amount, 0);
      // The system left behind stays visited: until now only the vessel's presence made it so.
      const left = recordSystemVisit(state, commanderId, from);
      const moved = recordSystemVisit(
        withVessel(left, commanderId, { systemId, bodyId: null }),
        commanderId,
        systemId,
      );
      // Arriving with too little NT-9 for any jump out: say so, with the ways out (AR-0151).
      const stranded = strandedOf(moved, commanderId, now);
      return {
        state: moved,
        ...(stranded === null ? {} : { events: [{ kind: STRANDED_EVENT, data: stranded }] }),
        readouts: {
          arrived: systemId,
          code: there === undefined ? systemId : galaxy.designations(there).code,
          from,
          ly: Math.round(ly * 10) / 10,
          nt9,
          left: round3(availableNutrillium(moved, commanderId, 'nt-9', now)),
        },
      };
    },
  });
}
