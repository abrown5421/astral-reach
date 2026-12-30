// Crew and transfers (AR-0105; 0055 46d, 0097 D1). The Commander moves crew between departments;
// a transfer takes time, and crew in transfer count for neither department. More crew makes a
// department's tasks faster (AR-0104); losses slow a department but never stop it: with no crew its
// head still runs one slot at minimum speed (0062 92a).
//
// A transfer is a `crew-transfer` timer: the crew leave at once and arrive when it ends, so nothing
// else needs storing. Other systems change crew through `removeCrew` (death, injury), `returnCrew`
// (recovery) and `addTrainedCrew` (woken passengers trained as crew, E20).

import { z } from 'zod';
import { defineCommand, reject, type EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { defineTimerKinds, scheduleTimer, timerKind, type TimerKinds } from '../timers/index.js';
import { timerEndsAt } from '../timers/schema.js';
import { tuning } from '../tuning/index.js';
import { departmentsOf } from './access.js';
import { DEPARTMENT_NAMES, DepartmentIdSchema, type DepartmentId } from './schema.js';

/** The timer kind that delivers transferred crew. */
export const CREW_TRANSFER_TIMER = 'crew-transfer';

const TransferPayloadSchema = z.strictObject({
  from: DepartmentIdSchema,
  to: DepartmentIdSchema,
  count: z.number().int().min(1),
});

/** A transfer in progress, as the view shows it. */
export interface CrewTransfer {
  readonly from: DepartmentId;
  readonly to: DepartmentId;
  readonly count: number;
  readonly arrivesAt: number;
}

function setCrew(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  crew: number,
): GalaxyState {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return state;
  return {
    ...state,
    departments: {
      ...state.departments,
      [commanderId]: { ...own, [department]: { ...own[department], crew } },
    },
  };
}

/**
 * Takes up to `count` crew out of a department (deaths, injuries): never below zero. Returns the
 * new state and how many were actually taken.
 */
export function removeCrew(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  count: number,
): { readonly state: GalaxyState; readonly removed: number } {
  const crew = departmentsOf(state, commanderId)?.[department].crew ?? 0;
  const removed = Math.max(0, Math.min(crew, Math.floor(count)));
  return { state: setCrew(state, commanderId, department, crew - removed), removed };
}

/** Puts crew back into a department (recovered from injury, or arriving from a transfer). */
export function returnCrew(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  count: number,
): GalaxyState {
  const crew = departmentsOf(state, commanderId)?.[department].crew;
  if (crew === undefined) return state;
  return setCrew(state, commanderId, department, crew + Math.max(0, Math.floor(count)));
}

/** Adds newly trained crew (woken passengers, E20) to a department. */
export const addTrainedCrew = returnCrew;

/** A Commander's transfers in progress, soonest first. */
export function transfersOf(state: GalaxyState, commanderId: string): CrewTransfer[] {
  return state.timers
    .filter((t) => t.kind === CREW_TRANSFER_TIMER && t.owner === commanderId)
    .map((t) => {
      const { from, to, count } = TransferPayloadSchema.parse(t.payload);
      return { from, to, count, arrivesAt: timerEndsAt(t) };
    });
}

/** The `crew-transfer` timer kind: the crew arrive. Register it in the game rules. */
export const CREW_TIMER_KINDS: TimerKinds = defineTimerKinds({
  [CREW_TRANSFER_TIMER]: timerKind(TransferPayloadSchema, (state, timer) => {
    if (timer.owner === null) return { state, events: [] };
    const { from, to, count } = timer.payload;
    return {
      state: returnCrew(state, timer.owner, to, count),
      events: [{ kind: 'crew-transfer-arrived', data: { from, to, count } }],
    };
  }),
});

/** `transfer-crew`: moves crew from one unlocked department to another, arriving after the transfer time. */
export const transferCrew = defineCommand(
  'transfer-crew',
  {
    from: DepartmentIdSchema,
    to: DepartmentIdSchema,
    count: z.number().int().min(1).max(1000),
  },
  (state, { from, to, count }, { commanderId, now }) => {
    const own = departmentsOf(state, commanderId);
    if (own === undefined) return reject('NOT_FOUND', 'You have no departments.');
    if (from === to) return reject('VALIDATION', 'Choose two different departments.');
    for (const id of [from, to]) {
      if (!own[id].unlocked)
        return reject('NOT_ALLOWED', `${DEPARTMENT_NAMES[id]} isn't open yet.`);
    }
    if (own[from].crew < count) {
      return reject(
        'NOT_ALLOWED',
        `${DEPARTMENT_NAMES[from]} has only ${own[from].crew} crew to move.`,
      );
    }
    const taken = removeCrew(state, commanderId, from, count);
    const scheduled = scheduleTimer(
      taken.state,
      {
        kind: CREW_TRANSFER_TIMER,
        duration: tuning.departments.crewTransferTime.value,
        payload: { from, to, count },
        owner: commanderId,
      },
      now,
      CREW_TIMER_KINDS,
    );
    if (!scheduled.ok) throw new Error(scheduled.error.message);
    const events: EventInput[] = [
      {
        kind: 'crew-transfer-started',
        data: { from, to, count, arrivesAt: timerEndsAt(scheduled.timer) },
      },
    ];
    return { state: scheduled.state, events };
  },
);

/** The crew commands. */
export const CREW_COMMANDS = [transferCrew] as const;
