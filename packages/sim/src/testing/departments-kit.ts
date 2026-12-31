// Test kit for departments (E10). Test-only: excluded from the build.
//
// Stand-in task kinds and a stand-in input kind ("supplies", kept as changes on the Commander), a
// galaxy with placed Commanders, and helpers to send commands and advance time the way the API does.

import { z } from 'zod';
import { changeKind, defineChangeKinds, recordChange, viewEntity } from '../changes/index.js';
import { placeCommanders } from '../commanders/index.js';
import {
  applyCommand,
  defineCommandRegistry,
  type CommandRegistry,
  type GameEvent,
  type Rejection,
} from '../commands/index.js';
import {
  CREW_COMMANDS,
  CREW_TIMER_KINDS,
  HEAD_COMMANDS,
  HEAD_DEPARTURE_TIMER,
  HEAD_TIMER_KINDS,
  raiseLevelCommand,
  raiseLevelKind,
  STARTING_DEPARTMENT_IDS,
  type DepartmentLevelHooks,
  defineTaskSystem,
  taskCommands,
  taskKind,
  taskTimerKinds,
  type TaskInputKind,
  type TaskKind,
  type DepartmentId,
  type TaskSystem,
} from '../departments/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { CURRENT_GENERATOR_VERSION } from '../generators/index.js';
import { rootSeed } from '../seed/index.js';
import { gameDays } from '../time/index.js';
import { neglectTimerKinds, NO_HOLDINGS } from '../neglect/index.js';
import { advanceTo, defineTimerKinds, type TimerKinds } from '../timers/index.js';
import { CRYO_UPKEEP_TIMER } from '../survival/cryo.js';
import { FOOD_RUNS_OUT_TIMER, STARVATION_TIMER } from '../survival/food.js';
import { tuning } from '../tuning/index.js';

export const T0 = 1_767_225_600_000;

const supplyEntity = (commanderId: string): string => `commander:${commanderId}/supplies:test`;

const SUPPLY_CHANGES = defineChangeKinds({
  'test-supply': changeKind(
    z.object({ id: z.string(), delta: z.number() }),
    (entity, { id, delta }) => {
      const current = entity as Record<string, number>;
      return { ...current, [id]: (current[id] ?? 0) + delta };
    },
  ),
});

/** How much of a stand-in supply a Commander has. */
export function suppliesOf(state: GalaxyState, commanderId: string): Record<string, number> {
  const viewed = viewEntity<Record<string, number>>(
    state,
    supplyEntity(commanderId),
    {},
    SUPPLY_CHANGES,
  );
  if (!viewed.ok) throw new Error(viewed.error.message);
  return viewed.value;
}

/** Gives (or with a negative amount, takes) a stand-in supply. */
export function grantSupply(
  state: GalaxyState,
  commanderId: string,
  id: string,
  delta: number,
  now: number,
): GalaxyState {
  const recorded = recordChange(
    state,
    { entity: supplyEntity(commanderId), kind: 'test-supply', data: { id, delta } },
    now,
    SUPPLY_CHANGES,
  );
  if (!recorded.ok) throw new Error(recorded.error.message);
  return recorded.value.state;
}

/** The stand-in input kind: supplies. */
export const SUPPLY_INPUT: TaskInputKind = {
  available: (state, commanderId, id) => suppliesOf(state, commanderId)[id] ?? 0,
  take: (state, commanderId, id, amount, now) => grantSupply(state, commanderId, id, -amount, now),
  give: (state, commanderId, id, amount, now) => grantSupply(state, commanderId, id, amount, now),
};

/** A stand-in single-department task: `days` of base time, optionally taking supplies. */
export function standInTask(
  id: string,
  lead: TaskKind['lead'],
  options: {
    readonly support?: TaskKind['support'];
    readonly days?: number;
    readonly takes?: Readonly<Record<string, number>>;
    readonly check?: TaskKind['check'];
  } = {},
): TaskKind {
  return taskKind({
    id,
    name: `Stand-in ${id}`,
    lead,
    ...(options.support === undefined ? {} : { support: options.support }),
    params: z.strictObject({ note: z.string().optional() }),
    baseDuration: () => gameDays(options.days ?? 10),
    inputs: () =>
      Object.entries(options.takes ?? {}).map(([supply, amount]) => ({
        kind: 'supplies',
        id: supply,
        amount,
      })),
    ...(options.check === undefined ? {} : { check: options.check }),
    complete: (state, _commanderId, task, { rng }) => ({
      state,
      readouts: { roll: rng.nextInt(1, 1000), note: task.params.note ?? null },
    }),
  });
}

/** The stand-in kinds most tests use. */
export const STAND_IN_KINDS: readonly TaskKind[] = [
  standInTask('survey', 'science'),
  standInTask('ground-survey', 'science', { support: 'tactical' }),
  standInTask('patrol', 'tactical'),
  standInTask('refine', 'mining-and-refining', { takes: { ore: 5 } }),
  standInTask('farm', 'farming'),
  standInTask('picky', 'engineering', {
    check: (_state, _commanderId, params) =>
      (params as { note?: string }).note === 'no' ? 'Not today.' : undefined,
  }),
];

export interface DepartmentsWorld {
  readonly system: TaskSystem;
  readonly commands: CommandRegistry;
  readonly timerKinds: TimerKinds;
}

/**
 * A task system of stand-in kinds with the commands and timers that go with it; with `levels`, the
 * raise-department-level kind and command too (AR-0107).
 */
export function standInWorld(
  kinds: readonly TaskKind[] = STAND_IN_KINDS,
  levels?: DepartmentLevelHooks,
): DepartmentsWorld {
  const system = defineTaskSystem({
    kinds: levels === undefined ? kinds : [...kinds, raiseLevelKind(levels)],
    inputs: { supplies: SUPPLY_INPUT },
  });
  return {
    system,
    commands: defineCommandRegistry([
      ...taskCommands(system),
      ...CREW_COMMANDS,
      ...HEAD_COMMANDS,
      ...(levels === undefined ? [] : [raiseLevelCommand(system)]),
    ]),
    // Placed Commanders carry a neglect decay timer (AR-0097), so its kind is registered too.
    timerKinds: defineTimerKinds({
      ...neglectTimerKinds(NO_HOLDINGS),
      ...taskTimerKinds(system),
      ...CREW_TIMER_KINDS,
      ...HEAD_TIMER_KINDS,
    }),
  };
}

/**
 * The galaxy without the food clock's and cryo bay's timers (AR-0164, AR-0165): for tests about
 * something else that skip
 * days or weeks, or register only their own timer kinds. The food's own tests keep the clock.
 */
export function withoutFoodClock(state: GalaxyState): GalaxyState {
  return {
    ...state,
    timers: state.timers.filter(
      (t) =>
        t.kind !== FOOD_RUNS_OUT_TIMER &&
        t.kind !== STARVATION_TIMER &&
        t.kind !== CRYO_UPKEEP_TIMER,
    ),
  };
}

/**
 * A galaxy with Commanders placed at T0 through every starting part. By default each starting
 * department gets the crew reference (10, still 90 in all), so the crew factor is 1, and every head
 * is Conventional (no effect on speed) and stays: no departures. So durations equal their base.
 * `seededCrew` keeps the seeded split; `seededHeads` keeps the seeded traits and departures;
 * `foodClock` keeps the food clock's timers (AR-0164).
 */
export function departmentsGalaxy(
  text = 'departments-kit',
  commanderIds: readonly string[] = ['a'],
  options: {
    readonly seededCrew?: boolean;
    readonly seededHeads?: boolean;
    readonly foodClock?: boolean;
  } = {},
): GalaxyState {
  let state = placeCommanders(
    createGalaxyState(rootSeed(text), CURRENT_GENERATOR_VERSION, T0),
    commanderIds,
    T0,
  );
  if (options.foodClock !== true) state = withoutFoodClock(state);
  if (options.seededHeads !== true) {
    state = { ...state, timers: state.timers.filter((t) => t.kind !== HEAD_DEPARTURE_TIMER) };
    for (const id of commanderIds) {
      const own = state.departments[id];
      if (own === undefined) continue;
      const neutral = Object.fromEntries(
        Object.entries(own).map(([department, d]) => [
          department,
          { ...d, head: d.head === null ? null : { ...d.head, trait: 'conventional' as const } },
        ]),
      ) as typeof own;
      state = { ...state, departments: { ...state.departments, [id]: neutral } };
    }
  }
  if (options.seededCrew === true) return state;
  for (const id of commanderIds) {
    for (const department of STARTING_DEPARTMENT_IDS) {
      state = withCrew(state, id, department, tuning.departments.crewReference.value);
    }
  }
  return state;
}

/** The state with a department's crew set (test setup only; real changes go through commands). */
export function withCrew(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  crew: number,
): GalaxyState {
  const own = state.departments[commanderId];
  if (own === undefined) throw new Error(`${commanderId} has no departments`);
  return {
    ...state,
    departments: {
      ...state.departments,
      [commanderId]: { ...own, [department]: { ...own[department], crew } },
    },
  };
}

/**
 * The state with crew morale neutral: favor with the Crew at 50, so task durations carry no morale
 * factor (test setup only; real favor changes go through the favor change API).
 */
export function neutralMorale(state: GalaxyState, commanderId = 'a'): GalaxyState {
  const favor = state.favor[commanderId];
  const crew = favor?.holders['crew'];
  if (favor === undefined || crew === undefined) throw new Error(`${commanderId} has no Crew`);
  return {
    ...state,
    favor: {
      ...state.favor,
      [commanderId]: { ...favor, holders: { ...favor.holders, crew: { ...crew, value: 50 } } },
    },
  };
}

export type Sent =
  | { readonly ok: true; readonly state: GalaxyState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly rejection: Rejection; readonly state: GalaxyState };

/** Advances to `now`, then applies the command, as the API does. On rejection, the advanced state. */
export function send(
  world: DepartmentsWorld,
  state: GalaxyState,
  command: unknown,
  now: number,
  commanderId = 'a',
): Sent {
  const advanced = advance(world, state, now);
  const result = applyCommand(world.commands, advanced.state, command, { now, commanderId });
  if (!result.ok) return { ok: false, rejection: result.rejection, state: advanced.state };
  return { ok: true, state: result.state, events: [...advanced.events, ...result.events] };
}

/** Like {@link send}, but throws on rejection. */
export function must(
  world: DepartmentsWorld,
  state: GalaxyState,
  command: unknown,
  now: number,
  commanderId = 'a',
): { readonly state: GalaxyState; readonly events: readonly GameEvent[] } {
  const sent = send(world, state, command, now, commanderId);
  if (!sent.ok) throw new Error(`${sent.rejection.code}: ${sent.rejection.message}`);
  return sent;
}

/** Advances to `now`; throws on a timer error. */
export function advance(
  world: DepartmentsWorld,
  state: GalaxyState,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly GameEvent[] } {
  const advanced = advanceTo(state, now, world.timerKinds);
  if (!advanced.ok) throw new Error(advanced.error.message);
  return advanced;
}
