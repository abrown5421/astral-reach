// Injuries (AR-0167; 0041 79c, 79i, 0042 80i, 0059, 0102 N1): crew hurt by containment incidents,
// refining accidents, hazardous landings, dangerous prey and toxic meat.
//
// - **Injured crew leave their department** until they heal (they don't count toward its crew) but
//   still eat (they count in the food headcount).
// - **Each injury** is a group of crew from one department with one severity (minor, serious or
//   critical) and one cause. An `injury-course` timer marks its next change.
// - **Untreated:** minor injuries heal on their own; serious ones worsen to critical; critical ones
//   kill some, and the survivors pull through as minor. Every step takes a while, so absence alone
//   is never a disaster (0041 79i), and no one dies of a minor or serious injury.
// - **Treated** (`treat-injuries`, Medical): Medpacs from the ship stores, one a person. Treated crew
//   heal, whatever the severity, a while after treatment ends. **Field Medicine** (Bloom, NT-3,
//   AR-0147) heals faster and stretches the Medpacs (a better Medpac).
// - **Deaths** are permanent: those crew don't come back (0042 80i), and the food headcount drops.
// Numbers are provisional (Q95).

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import { departmentsOf } from '../departments/access.js';
import { removeCrew, returnCrew } from '../departments/crew.js';
import { DEPARTMENT_IDS, type DepartmentId } from '../departments/schema.js';
import { taskKind, type TaskInputKind, type TaskKind } from '../departments/tasks.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { boostInput } from '../nutrillium/boosts.js';
import { toRealMs, type GameDuration } from '../time/index.js';
import {
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { rescheduleFood, settleFood } from './food.js';
import {
  INJURY_SEVERITIES,
  type CommanderInjuries,
  type Injury,
  type InjuryCause,
  type InjurySeverity,
} from './injuries-schema.js';
import { storesOf, withStores } from './manifest.js';

export const INJURY_TIMER = 'injury-course';
export const TREAT_INJURIES = 'treat-injuries';
/** The Bloom boost for medicine (AR-0147). */
export const FIELD_MEDICINE = 'bloom-field-medicine';
/** The task input kind for the ship stores (Medpacs). */
export const STORES_INPUT_KIND = 'stores';
export const MEDPACS = 'medpacs';

export const CREW_INJURED_EVENT = 'crew-injured';
export const INJURIES_HEALED_EVENT = 'injuries-healed';
export const INJURIES_WORSENED_EVENT = 'injuries-worsened';
export const INJURY_DEATHS_EVENT = 'injury-deaths';

type Outcome = { readonly state: GalaxyState; readonly events: EventInput[] };

const EMPTY: CommanderInjuries = { nextId: 1, list: [] };

/** A Commander's injured crew (none if nothing is stored). */
export function injuriesOf(state: GalaxyState, commanderId: CommanderId): CommanderInjuries {
  return state.injuries[commanderId] ?? EMPTY;
}

function withInjuries(
  state: GalaxyState,
  commanderId: CommanderId,
  injuries: CommanderInjuries,
): GalaxyState {
  return { ...state, injuries: { ...state.injuries, [commanderId]: injuries } };
}

/** How many crew are injured now. */
export function injuredCount(state: GalaxyState, commanderId: CommanderId): number {
  return injuriesOf(state, commanderId).list.reduce((sum, i) => sum + i.count, 0);
}

/** Injured crew by department. */
export function injuredBy(
  state: GalaxyState,
  commanderId: CommanderId,
): Partial<Record<DepartmentId, number>> {
  const out: Partial<Record<DepartmentId, number>> = {};
  for (const i of injuriesOf(state, commanderId).list) {
    out[i.department] = (out[i.department] ?? 0) + i.count;
  }
  return out;
}

const scaled = (duration: GameDuration, factor: number) => (duration * factor) as GameDuration;

/** Sets the injury's next change `span` from now, replacing any timer it had. */
function place(
  state: GalaxyState,
  commanderId: CommanderId,
  injury: Injury,
  span: GameDuration,
  now: number,
): GalaxyState {
  const cleared = injury.timerId === null ? state : cancelTimer(state, injury.timerId).state;
  const scheduled = scheduleTimer(
    cleared,
    { kind: INJURY_TIMER, duration: span, payload: { injuryId: injury.id }, owner: commanderId },
    now,
    INJURY_TIMER_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  const placed: Injury = {
    ...injury,
    timerId: scheduled.timer.id,
    changesAt: now + toRealMs(span),
  };
  const own = injuriesOf(scheduled.state, commanderId);
  const exists = own.list.some((i) => i.id === injury.id);
  return withInjuries(scheduled.state, commanderId, {
    ...own,
    list: exists ? own.list.map((i) => (i.id === injury.id ? placed : i)) : [...own.list, placed],
  });
}

function drop(state: GalaxyState, commanderId: CommanderId, injury: Injury): GalaxyState {
  const cleared = injury.timerId === null ? state : cancelTimer(state, injury.timerId).state;
  const own = injuriesOf(cleared, commanderId);
  return withInjuries(cleared, commanderId, {
    ...own,
    list: own.list.filter((i) => i.id !== injury.id),
  });
}

/** The department with the most crew (ties: the first in the canonical order), or null. */
function largestDepartment(state: GalaxyState, commanderId: CommanderId): DepartmentId | null {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return null;
  let best: DepartmentId | null = null;
  for (const id of DEPARTMENT_IDS) {
    const crew = own[id]?.crew ?? 0;
    if (crew > 0 && (best === null || crew > (own[best]?.crew ?? 0))) best = id;
  }
  return best;
}

export interface Injuring {
  readonly count: number;
  readonly severity: InjurySeverity;
  readonly cause: InjuryCause;
  /** The department they come from; the largest ones when unset or when it runs short. */
  readonly department?: DepartmentId;
}

/**
 * Injures crew: takes them out of their department into an injury that runs its course. Never
 * more than the crew there is. Returns the state, how many were hurt and the events.
 */
export function injure(
  state: GalaxyState,
  commanderId: CommanderId,
  injuring: Injuring,
  now: number,
): Outcome & { readonly injured: number } {
  let next = state;
  let left = Math.max(0, Math.floor(injuring.count));
  let injured = 0;
  const events: EventInput[] = [];
  const preferred = injuring.department;
  const preferredCrew =
    preferred === undefined ? 0 : (departmentsOf(next, commanderId)?.[preferred]?.crew ?? 0);
  let from: DepartmentId | null =
    preferred !== undefined && preferredCrew > 0 ? preferred : largestDepartment(next, commanderId);
  while (left > 0 && from !== null) {
    const taken = removeCrew(next, commanderId, from, left);
    if (taken.removed === 0) break;
    const own = injuriesOf(taken.state, commanderId);
    const id = `injury-${String(own.nextId)}`;
    next = place(
      withInjuries(taken.state, commanderId, { ...own, nextId: own.nextId + 1 }),
      commanderId,
      {
        id,
        department: from,
        count: taken.removed,
        severity: injuring.severity,
        cause: injuring.cause,
        treated: false,
        timerId: null,
        changesAt: now,
      },
      tuning.survival.injuries.value.untreated[injuring.severity],
      now,
    );
    events.push({
      kind: CREW_INJURED_EVENT,
      data: {
        injuryId: id,
        department: from,
        count: taken.removed,
        severity: injuring.severity,
        cause: injuring.cause,
      },
    });
    injured += taken.removed;
    left -= taken.removed;
    from = largestDepartment(next, commanderId);
  }
  return { state: next, injured, events };
}

/** The next severity down (treatment) or up (worsening). */
function stepped(severity: InjurySeverity, by: 1 | -1): InjurySeverity {
  const i = Math.min(
    INJURY_SEVERITIES.length - 1,
    Math.max(0, INJURY_SEVERITIES.indexOf(severity) + by),
  );
  return INJURY_SEVERITIES[i] ?? severity;
}

function heal(state: GalaxyState, commanderId: CommanderId, injury: Injury): Outcome {
  const back = returnCrew(
    drop(state, commanderId, injury),
    commanderId,
    injury.department,
    injury.count,
  );
  return {
    state: back,
    events: [
      {
        kind: INJURIES_HEALED_EVENT,
        data: { injuryId: injury.id, department: injury.department, count: injury.count },
      },
    ],
  };
}

/** An injury's next change: it heals, worsens, or (critical and untreated) kills some. */
function runCourse(
  state: GalaxyState,
  commanderId: CommanderId,
  injury: Injury,
  now: number,
): Outcome {
  const t = tuning.survival.injuries.value;
  // The fired timer is gone already.
  const current = { ...injury, timerId: null };
  if (current.treated || current.severity === 'minor') return heal(state, commanderId, current);
  if (current.severity === 'serious') {
    const worse = { ...current, severity: stepped(current.severity, 1) };
    return {
      state: place(state, commanderId, worse, t.untreated[worse.severity], now),
      events: [
        {
          kind: INJURIES_WORSENED_EVENT,
          data: { injuryId: current.id, count: current.count, severity: worse.severity },
        },
      ],
    };
  }
  // Critical and untreated: some die; the survivors pull through as minor.
  const died = Math.min(current.count, Math.max(1, Math.round(current.count * t.criticalDeaths)));
  const survivors = current.count - died;
  const settled = settleFood(state, commanderId, now);
  const next =
    survivors === 0
      ? drop(settled, commanderId, current)
      : place(
          settled,
          commanderId,
          { ...current, count: survivors, severity: 'minor' },
          t.untreated.minor,
          now,
        );
  return {
    state: rescheduleFood(next, commanderId, now),
    events: [
      {
        kind: INJURY_DEATHS_EVENT,
        data: { injuryId: current.id, department: current.department, died, survivors },
      },
    ],
  };
}

const InjuryPayloadSchema = z.strictObject({ injuryId: z.string() });

/** The injury timer kind. */
export const INJURY_TIMER_KINDS: TimerKinds = defineTimerKinds({
  [INJURY_TIMER]: timerKind(InjuryPayloadSchema, (state, timer, { now }) => {
    const commanderId = timer.owner;
    if (commanderId === null) return { state, events: [] };
    const injury = injuriesOf(state, commanderId).list.find((i) => i.id === timer.payload.injuryId);
    if (injury === undefined) return { state, events: [] };
    return runCourse(state, commanderId, injury, now);
  }),
});

// ---------------------------------------------------------------------------------------------
// Treatment

/** The ship stores as a task input: Medpacs for treatment. */
export const STORES_INPUT: TaskInputKind = {
  available: (state, commanderId, id) =>
    id === MEDPACS ? storesOf(state, commanderId).medpacs : 0,
  take: (state, commanderId, id, amount) => {
    if (id !== MEDPACS) throw new Error(`The ship stores give no ${id} to tasks.`);
    const stores = storesOf(state, commanderId);
    return withStores(state, commanderId, { ...stores, medpacs: stores.medpacs - amount });
  },
  give: (state, commanderId, id, amount) => {
    if (id !== MEDPACS) throw new Error(`The ship stores take no ${id} from tasks.`);
    const stores = storesOf(state, commanderId);
    return withStores(state, commanderId, { ...stores, medpacs: stores.medpacs + amount });
  },
  label: (id) => (id === MEDPACS ? 'Medpacs' : id),
};

export const TreatInjuriesParamsSchema = z.strictObject({
  injuryId: z.string().min(1),
  /** Field Medicine (Bloom): faster healing and fewer Medpacs. */
  boost: z.literal(FIELD_MEDICINE).optional(),
});
export type TreatInjuriesParams = z.output<typeof TreatInjuriesParamsSchema>;

/** Medpacs a treatment of `count` crew takes. */
export function medpacsFor(count: number, fieldMedicine: boolean): number {
  const t = tuning.survival.injuries.value;
  const share = fieldMedicine ? t.fieldMedicine.medpacs : 1;
  return Math.max(1, Math.ceil(count * t.medpacsPerPerson * share));
}

const injuryOf = (state: GalaxyState, commanderId: CommanderId, injuryId: string) =>
  injuriesOf(state, commanderId).list.find((i) => i.id === injuryId);

/** The `treat-injuries` task kind: Medical treats one injury with Medpacs. */
export function treatInjuriesKind(): TaskKind {
  return taskKind({
    id: TREAT_INJURIES,
    name: 'Treat Injuries',
    lead: 'medical',
    params: TreatInjuriesParamsSchema,
    baseDuration: () => tuning.survival.injuries.value.treatTime,
    inputs: (state, commanderId, params) => {
      const boosted = params.boost !== undefined;
      const count = injuryOf(state, commanderId, params.injuryId)?.count ?? 1;
      return [
        { kind: STORES_INPUT_KIND, id: MEDPACS, amount: medpacsFor(count, boosted) },
        ...(boosted ? [boostInput(FIELD_MEDICINE)] : []),
      ];
    },
    check: (state, commanderId, params) => {
      const injury = injuryOf(state, commanderId, params.injuryId);
      if (injury === undefined) return 'There is no such injury.';
      if (injury.treated) return 'They have been treated already.';
      const running = state.tasks[commanderId]?.running ?? [];
      const busy = running.some(
        (t) =>
          t.kind === TREAT_INJURIES &&
          (t.params as { injuryId?: unknown }).injuryId === params.injuryId,
      );
      return busy ? 'Medical is treating them already.' : undefined;
    },
    complete: (state, commanderId, task, { now }) => {
      const injury = injuryOf(state, commanderId, task.params.injuryId);
      // They healed or died while Medical worked: the Medpacs were used anyway.
      if (injury === undefined) return { state, readouts: { injuryId: task.params.injuryId } };
      const t = tuning.survival.injuries.value;
      const boosted = task.params.boost !== undefined;
      const span = boosted ? scaled(t.treatedHeal, t.fieldMedicine.time) : t.treatedHeal;
      const treated: Injury = { ...injury, treated: true, severity: stepped(injury.severity, -1) };
      const next = place(state, commanderId, treated, span, now);
      return {
        state: next,
        readouts: {
          injuryId: injury.id,
          count: injury.count,
          severity: treated.severity,
          healsAt: now + toRealMs(span),
          fieldMedicine: boosted,
        },
      };
    },
  });
}
