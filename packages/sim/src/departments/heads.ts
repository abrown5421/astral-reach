// Department Heads over time (AR-0106; 0055 46c, 0097 D3). Every head's departure is rolled when
// they take charge and scheduled as one `head-departure` timer, so a head lost while the Commander
// is offline resolves on catch-up like any timer. When it ends, the head retires or dies, a Deputy
// (no benefit, no drawback) runs the department and three seeded crew candidates wait for the
// Commander's `choose-head`. The game never chooses for them.

import { z } from 'zod';
import { defineCommand, reject, type EventInput } from '../commands/index.js';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { childSeed } from '../seed/index.js';
import { toGameDuration } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind, type TimerKinds } from '../timers/index.js';
import { departmentsOf, gameYearsBetween } from './access.js';
import {
  HEAD_DEPARTURE_TIMER,
  headsOf,
  rollCandidates,
  rollDeparture,
  type HeadRng,
} from './heads-build.js';
import {
  DEPARTMENT_NAMES,
  DepartmentIdSchema,
  type Department,
  type DepartmentHead,
  type DepartmentId,
} from './schema.js';

const HeadDeparturePayloadSchema = z.strictObject({
  department: DepartmentIdSchema,
  headId: z.string().regex(/^head-\d+$/),
  cause: z.enum(['retired', 'died']),
});

/** A galaxy's head streams: the `head` stream of each head's ID, by its generator version's seeds. */
export function headRngFor(state: GalaxyState): HeadRng {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { generator } = found;
  return (headId, purpose) =>
    generator.rng(childSeed(generator.seeds.stream(state.seed, 'head', headId), purpose));
}

function withDepartment(
  state: GalaxyState,
  commanderId: string,
  id: DepartmentId,
  department: Department,
): GalaxyState {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return state;
  return {
    ...state,
    departments: { ...state.departments, [commanderId]: { ...own, [id]: department } },
  };
}

// Only to validate payloads when scheduling; the real kind (with its handler) is HEAD_TIMER_KINDS.
const SCHEDULING_KINDS = defineTimerKinds({
  [HEAD_DEPARTURE_TIMER]: timerKind(HeadDeparturePayloadSchema, (state) => ({ state, events: [] })),
});

/** Schedules the end of a head's service, rolled from their own stream. */
export function scheduleHeadDeparture(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  head: DepartmentHead,
  now: number,
): GalaxyState {
  const departure = rollDeparture(
    headRngFor(state)(head.id, 'departure'),
    head.bornAt,
    head.appointedAt,
  );
  const scheduled = scheduleTimer(
    state,
    {
      kind: HEAD_DEPARTURE_TIMER,
      duration: toGameDuration(Math.max(0, departure.at - now)),
      payload: { department, headId: head.id, cause: departure.cause },
      owner: commanderId,
    },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/** Schedules the departure of every head a Commander has (their starting heads). */
export function scheduleHeadDepartures(
  state: GalaxyState,
  commanderId: string,
  now: number,
): GalaxyState {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return state;
  return headsOf(own).reduce(
    (next, { department, head }) => scheduleHeadDeparture(next, commanderId, department, head, now),
    state,
  );
}

/** The `head-departure` timer kind: the head retires or dies and a Deputy takes over. */
export const HEAD_TIMER_KINDS: TimerKinds = defineTimerKinds({
  [HEAD_DEPARTURE_TIMER]: timerKind(HeadDeparturePayloadSchema, (state, timer, { now }) => {
    const commanderId = timer.owner;
    const { department, headId, cause } = timer.payload;
    const own = commanderId === null ? undefined : departmentsOf(state, commanderId);
    const current = own?.[department];
    // Already gone some other way (or the Commander left the galaxy): nothing to do.
    if (commanderId === null || current?.head?.id !== headId) return { state, events: [] };
    const head = current.head;

    let next = state;
    const candidates = rollCandidates(headRngFor(state)(headId, 'candidates'), now, () => {
      const made = nextId(next, 'head');
      next = made.state;
      return made.id;
    });
    next = withDepartment(next, commanderId, department, { ...current, head: null, candidates });
    const events: EventInput[] = [
      {
        kind: cause === 'died' ? 'head-died' : 'head-retired',
        data: {
          department,
          headId,
          trait: head.trait,
          age: gameYearsBetween(head.bornAt, now),
          candidates: candidates.map((c) => c.id),
        },
      },
    ];
    return { state: next, events };
  }),
});

/** `choose-head`: appoints one of a vacant department's three candidates (0097 D3). */
export const chooseHead = defineCommand(
  'choose-head',
  { department: DepartmentIdSchema, candidateId: z.string().min(1).max(64) },
  (state, { department, candidateId }, { commanderId, now }) => {
    const own = departmentsOf(state, commanderId);
    if (own === undefined) return reject('NOT_FOUND', 'You have no departments.');
    const current = own[department];
    const name = DEPARTMENT_NAMES[department];
    if (current.head !== null) return reject('CONFLICT', `${name} already has a head.`);
    const candidate = current.candidates.find((c) => c.id === candidateId);
    if (candidate === undefined) {
      return reject('NOT_FOUND', `${name} has no candidate "${candidateId}".`);
    }
    const head: DepartmentHead = { ...candidate, appointedAt: now };
    const appointed = withDepartment(state, commanderId, department, {
      ...current,
      head,
      candidates: [],
    });
    const events: EventInput[] = [
      { kind: 'head-appointed', data: { department, headId: head.id, trait: head.trait } },
    ];
    return {
      state: scheduleHeadDeparture(appointed, commanderId, department, head, now),
      events,
    };
  },
);

/** The head commands. */
export const HEAD_COMMANDS = [chooseHead] as const;
