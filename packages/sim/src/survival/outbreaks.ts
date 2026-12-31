// Outbreaks (AR-0168; 0041, 0042, 0062 92f): disease among the crew and woken passengers.
//
// - **Exposure, never pure chance** (0041 79b): landing on or surveying worlds with life, hunting,
//   eating hunted meat, Enclave contact and traded goods each call `expose`. The seed picks which of
//   the galaxy's pathogens it is (only those of the Commander's milestone tier or below), then the
//   chance is base × Biochemical Similarity × (1 − resistance) (0042 80a). Resistance comes with
//   AR-0169; until then it is 0. A pathogen already raging among the crew can't start again.
// - **Severity** runs in eight half-steps over four levels: Mild, Serious, Severe, Critical
//   (0042 80b). An outbreak starts at its pathogen's virulence, raised by the milestone, never above
//   Serious.
// - **Each half-step** (about 3 real hours, an `outbreak-course` timer): a Mild outbreak may clear up
//   on its own; otherwise it rises one step. While the Commander is away, and until they've been
//   back long enough to respond, it can't rise above Serious (0062 92f).
// - **Untreated:** output falls (every department's tasks slow, by the worst outbreak's level);
//   from Serious some of those awake die; and favor with the Commander's own people falls each step
//   (an ambient loss, so the offline floor holds it back). Disease alone never ends the game.
// - **Treatment:** `treat-outbreak` (Medical) spends Medpacs, doses scaling with those awake, and
//   lowers the outbreak a half-step; below step 1 it's cured (0042 80e). The matching treatment
//   (AR-0169) cures at any level; with a Treatment Protocol for the pathogen (AR-0170), a targeted
//   one, for fewer doses.
// - **The pathogen puzzle** (AR-0170, `lab.ts`): each outbreak starts unidentified unless the
//   Commander holds a Pathogen Profile of its pathogen; the seed only picks pathogens that can come
//   by the source, so the source narrows the candidates honestly.
// - **Enclaves:** a Commander whose crew carries an outbreak can infect an Enclave they contact;
//   their favor with it drops (0041 79a). Contact itself arrives with encounters.
// Holdings and supply routes (E21) add spread later. Numbers are provisional (Q95).

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import { applyFavorChanges, favorOf } from '../favor/change.js';
import { awayAt, offlineFloorApplies } from '../favor/offline.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { currentMilestone } from '../milestones/engine.js';
import { surveyRng } from '../survey/index.js';
import { toRealMs } from '../time/index.js';
import {
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { awakeHeadcount, killAwake, rescheduleFood, settleFood } from './food.js';
import { MEDPACS, STORES_INPUT_KIND } from './injuries.js';
import {
  MEDICINE_INPUT_KIND,
  medicineOf,
  noteSeen,
  resistanceReduction,
  standingOrders,
  TREATMENT_FOR,
  TREATMENT_NAMES,
  TreatmentSchema,
} from './medicine.js';
import type { CommanderOutbreaks, ExposureSource, Outbreak } from './outbreaks-schema.js';
import { holdsProfile, holdsProtocol } from './pathogen-artifacts.js';
import { spreadsBy } from './pathogen-traits.js';
import { galaxyPathogens, pathogenOf, type InfectionType, type Pathogen } from './pathogens.js';

export const OUTBREAK_TIMER = 'outbreak-course';
export const TREAT_OUTBREAK = 'treat-outbreak';

export const OUTBREAK_STARTED_EVENT = 'outbreak-started';
export const OUTBREAK_WORSENED_EVENT = 'outbreak-worsened';
export const OUTBREAK_HELD_EVENT = 'outbreak-held';
export const OUTBREAK_CLEARED_EVENT = 'outbreak-cleared';
export const OUTBREAK_DEATHS_EVENT = 'outbreak-deaths';
export const OUTBREAK_TREATED_EVENT = 'outbreak-treated';
export const ENCLAVE_INFECTED_EVENT = 'enclave-infected';

export const SEVERITY_LEVELS = ['mild', 'serious', 'severe', 'critical'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];
/** The highest step an outbreak reaches while the Commander is away: Serious (0062 92f). */
export const OFFLINE_CAP_STEP = 4;
export const MAX_STEP = 8;

type Outcome = { readonly state: GalaxyState; readonly events: EventInput[] };

/** The level of a step: 1–2 Mild, 3–4 Serious, 5–6 Severe, 7–8 Critical. */
export function levelOf(step: number): SeverityLevel {
  return SEVERITY_LEVELS[Math.min(3, Math.max(0, Math.ceil(step / 2) - 1))] as SeverityLevel;
}

const EMPTY: CommanderOutbreaks = { nextId: 1, list: [] };

export function outbreaksOf(state: GalaxyState, commanderId: CommanderId): CommanderOutbreaks {
  return state.outbreaks[commanderId] ?? EMPTY;
}

export function withOutbreaks(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreaks: CommanderOutbreaks,
): GalaxyState {
  return { ...state, outbreaks: { ...state.outbreaks, [commanderId]: outbreaks } };
}

/**
 * How much less resistant the Commander's people are to an infection type: 0 until resistance
 * (AR-0169), then up to 0.75 (0042 80f).
 */
export type ResistanceOf = (
  state: GalaxyState,
  commanderId: CommanderId,
  type: InfectionType,
) => number;
export const NO_RESISTANCE: ResistanceOf = () => 0;

/** The share of output lost to the worst outbreak among the crew (0042 80b). */
export function outbreakOutputLoss(state: GalaxyState, commanderId: CommanderId): number {
  const loss = tuning.survival.outbreaks.value.outputLoss;
  return outbreaksOf(state, commanderId).list.reduce(
    (worst, o) => Math.max(worst, loss[levelOf(o.step)]),
    0,
  );
}

/** The milestone tier: which pathogens can strike, and how much harder (0041 79e). */
export function threatTier(state: GalaxyState, commanderId: CommanderId): number {
  return Math.min(3, Math.floor(currentMilestone(state, commanderId) / 2));
}

/** Sets the outbreak's next half-step from now, replacing any timer it had. */
function place(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreak: Outbreak,
  now: number,
): GalaxyState {
  const cleared = outbreak.timerId === null ? state : cancelTimer(state, outbreak.timerId).state;
  const span = tuning.survival.outbreaks.value.halfStep;
  const scheduled = scheduleTimer(
    cleared,
    {
      kind: OUTBREAK_TIMER,
      duration: span,
      payload: { outbreakId: outbreak.id },
      owner: commanderId,
    },
    now,
    OUTBREAK_TIMER_KINDS_BASE,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  const placed = { ...outbreak, timerId: scheduled.timer.id, changesAt: now + toRealMs(span) };
  const own = outbreaksOf(scheduled.state, commanderId);
  const exists = own.list.some((o) => o.id === outbreak.id);
  return withOutbreaks(scheduled.state, commanderId, {
    ...own,
    list: exists ? own.list.map((o) => (o.id === outbreak.id ? placed : o)) : [...own.list, placed],
  });
}

function end(state: GalaxyState, commanderId: CommanderId, outbreak: Outbreak): GalaxyState {
  const cleared = outbreak.timerId === null ? state : cancelTimer(state, outbreak.timerId).state;
  const own = outbreaksOf(cleared, commanderId);
  return withOutbreaks(cleared, commanderId, {
    ...own,
    list: own.list.filter((o) => o.id !== outbreak.id),
  });
}

export interface Exposure {
  readonly source: ExposureSource;
  /** Biochemical Similarity of the life met (~0.05 to 1). */
  readonly similarity: number;
  /** What exposed them, for the seeded roll (a body, a species, a trade). */
  readonly key: string;
}

/** The chance an exposure to a pathogen starts an outbreak (0042 80a). */
export function exposureChance(
  state: GalaxyState,
  commanderId: CommanderId,
  exposure: Pick<Exposure, 'source' | 'similarity'>,
  type: InfectionType,
  resistance: ResistanceOf = resistanceReduction,
): number {
  const base = tuning.survival.outbreaks.value.base[exposure.source];
  return base * exposure.similarity * (1 - resistance(state, commanderId, type));
}

/**
 * An exposure: the seed picks a pathogen of the Commander's tier and rolls the chance; on a hit an
 * outbreak starts. Nothing happens if that pathogen is raging already.
 */
export function expose(
  state: GalaxyState,
  commanderId: CommanderId,
  exposure: Exposure,
  now: number,
  resistance: ResistanceOf = resistanceReduction,
): Outcome {
  if (!(exposure.similarity > 0)) return { state, events: [] };
  const tier = threatTier(state, commanderId);
  const tiered = galaxyPathogens(state).filter((p) => p.tier <= tier);
  // Only pathogens that can come by this source (AR-0170), unless none of the tier can.
  const spread = tiered.filter((p) => spreadsBy(state, p, exposure.source));
  const pool = spread.length > 0 ? spread : tiered;
  if (pool.length === 0) return { state, events: [] };
  const rng = surveyRng(
    state,
    'exposure',
    `${commanderId}/${exposure.source}/${exposure.key}/${String(now)}`,
  );
  const pathogen = rng.pick(pool);
  const chance = exposureChance(state, commanderId, exposure, pathogen.type, resistance);
  if (!(rng.nextFloat() < chance)) return { state, events: [] };
  if (outbreaksOf(state, commanderId).list.some((o) => o.pathogenId === pathogen.id)) {
    return { state, events: [] };
  }
  return startOutbreak(state, commanderId, pathogen, exposure.source, now);
}

/** Starts an outbreak of a pathogen: at its virulence, raised by the tier, never above Serious. */
export function startOutbreak(
  state: GalaxyState,
  commanderId: CommanderId,
  pathogen: Pathogen,
  source: ExposureSource,
  now: number,
): Outcome {
  const own = outbreaksOf(state, commanderId);
  const id = `outbreak-${String(own.nextId)}`;
  // Resistance lowers the starting severity too (0042 80f): up to two half-steps at level 5.
  const softened = Math.round(resistanceReduction(state, commanderId, pathogen.type) * 2);
  const step = Math.max(
    1,
    Math.min(OFFLINE_CAP_STEP, pathogen.virulence + threatTier(state, commanderId) - softened),
  );
  // Medical has samples of this infection type now: research can start (AR-0169).
  const sampled = noteSeen(state, commanderId, pathogen.type);
  // A Pathogen Profile names it at once (AR-0170).
  const identified = holdsProfile(state, commanderId, pathogen.id);
  const next = place(
    withOutbreaks(sampled, commanderId, { ...own, nextId: own.nextId + 1 }),
    commanderId,
    {
      id,
      pathogenId: pathogen.id,
      step,
      source,
      startedAt: now,
      held: false,
      timerId: null,
      changesAt: now,
      lab: { results: {}, ruledOut: [], identified },
    },
    now,
  );
  return {
    state: next,
    events: [
      {
        kind: OUTBREAK_STARTED_EVENT,
        data: {
          outbreakId: id,
          source,
          level: levelOf(step),
          step,
          type: pathogen.type,
          identified,
        },
      },
    ],
  };
}

/** Ambient favor loss with every internal faction while an outbreak goes untreated. */
function outbreakLoss(
  state: GalaxyState,
  commanderId: CommanderId,
  base: number,
  now: number,
): Outcome {
  const changes = Object.entries(favorOf(state, commanderId).holders)
    .filter(([, record]) => record.kind === 'internal-faction')
    .map(([holderId]) => ({ holderId, delta: -base }));
  if (changes.length === 0 || base <= 0) return { state, events: [] };
  const changed = applyFavorChanges(state, commanderId, changes, {
    source: 'ambient',
    reason: 'outbreak',
    now,
  });
  return { state: changed.state, events: [...changed.events] };
}

/** One half-step of an outbreak: deaths and favor, then it clears, rises or holds. */
function runCourse(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreak: Outbreak,
  now: number,
): Outcome {
  const o = tuning.survival.outbreaks.value;
  const pathogen = pathogenOf(state, outbreak.pathogenId);
  const current = { ...outbreak, timerId: null };
  const level = levelOf(current.step);
  const rng = surveyRng(
    state,
    'outbreak-course',
    `${commanderId}/${current.id}/${current.pathogenId}/${String(now)}`,
  );
  const events: EventInput[] = [];
  let next = state;
  // Deaths, from Serious up.
  const lethality = pathogen?.lethality ?? 1;
  const deaths = o.deaths[level];
  const toll =
    level === 'mild'
      ? 0
      : level === 'serious'
        ? rng.chance(Math.min(1, deaths * lethality))
          ? 1
          : 0
        : Math.max(1, Math.round(awakeHeadcount(next, commanderId) * deaths * lethality));
  if (toll > 0) {
    next = settleFood(next, commanderId, now);
    const killed = killAwake(next, commanderId, toll);
    next = rescheduleFood(killed.state, commanderId, now);
    if (killed.died > 0) {
      events.push({
        kind: OUTBREAK_DEATHS_EVENT,
        data: { outbreakId: current.id, died: killed.died },
      });
    }
  }
  const lost = outbreakLoss(next, commanderId, o.favor[level], now);
  next = lost.state;
  events.push(...lost.events);
  // Standing medical orders treat it from stock while the Commander is away (0041 79i, AR-0169).
  if (pathogen !== undefined && awayAt(next, commanderId, now)) {
    const doses = outbreakDoses(next, commanderId);
    const targeted = treatmentDoses(next, commanderId, pathogen.id).doses;
    const ordered = standingOrders(next, commanderId, pathogen.type, doses, targeted);
    if (ordered.kind === 'cured') {
      events.push({
        kind: OUTBREAK_TREATED_EVENT,
        data: {
          outbreakId: current.id,
          step: 0,
          cured: true,
          orders: true,
          treatment: ordered.treatment,
        },
      });
      return { state: end(ordered.state, commanderId, current), events };
    }
    if (ordered.kind === 'eased') {
      const eased = easeOutbreak(
        withOutbreaks(ordered.state, commanderId, {
          ...outbreaksOf(ordered.state, commanderId),
          list: outbreaksOf(ordered.state, commanderId).list.map((x) =>
            x.id === current.id ? current : x,
          ),
        }),
        commanderId,
        current.id,
        1,
        now,
      );
      events.push(
        ...eased.events.map((e) => ({
          ...e,
          data: { ...(e.data as object), orders: true, crafted: ordered.crafted },
        })),
      );
      return { state: eased.state, events };
    }
  }
  // Then it clears, rises, or holds at Serious while the Commander is away.
  if (current.step <= 2 && rng.chance(pathogen?.clearChance ?? 0)) {
    events.push({ kind: OUTBREAK_CLEARED_EVENT, data: { outbreakId: current.id } });
    return { state: end(next, commanderId, current), events };
  }
  if (current.step >= MAX_STEP) return { state: place(next, commanderId, current, now), events };
  if (current.step >= OFFLINE_CAP_STEP && offlineFloorApplies(next, commanderId, now)) {
    if (!current.held) {
      events.push({
        kind: OUTBREAK_HELD_EVENT,
        data: { outbreakId: current.id, step: current.step },
      });
    }
    return { state: place(next, commanderId, { ...current, held: true }, now), events };
  }
  const worse = { ...current, step: current.step + 1, held: false };
  events.push({
    kind: OUTBREAK_WORSENED_EVENT,
    data: { outbreakId: current.id, step: worse.step, level: levelOf(worse.step) },
  });
  return { state: place(next, commanderId, worse, now), events };
}

const OutbreakPayloadSchema = z.strictObject({ outbreakId: z.string() });

const OUTBREAK_TIMER_KINDS_BASE: TimerKinds = defineTimerKinds({
  [OUTBREAK_TIMER]: timerKind(OutbreakPayloadSchema, (state, timer, { now }) => {
    const commanderId = timer.owner;
    if (commanderId === null) return { state, events: [] };
    const outbreak = outbreaksOf(state, commanderId).list.find(
      (o) => o.id === timer.payload.outbreakId,
    );
    if (outbreak === undefined) return { state, events: [] };
    return runCourse(state, commanderId, outbreak, now);
  }),
});

/** The outbreak timer kind. */
export const OUTBREAK_TIMER_KINDS: TimerKinds = OUTBREAK_TIMER_KINDS_BASE;

// ---------------------------------------------------------------------------------------------
// Treatment with Medpacs (0042 80e)

export const TreatOutbreakParamsSchema = z.strictObject({
  outbreakId: z.string().min(1),
  /** The matching treatment, once researched (AR-0169): a cure at any level. Medpacs otherwise. */
  treatment: TreatmentSchema.optional(),
});

/** Medpacs one course of treatment takes: doses scale with those awake. */
export function outbreakDoses(state: GalaxyState, commanderId: CommanderId): number {
  const perPerson = tuning.survival.outbreaks.value.dosesPerPerson;
  return Math.max(1, Math.ceil(awakeHeadcount(state, commanderId) * perPerson));
}

/**
 * The doses of the matching treatment an outbreak needs: fewer with a Treatment Protocol for its
 * pathogen, a targeted treatment (0078 98d).
 */
export function treatmentDoses(
  state: GalaxyState,
  commanderId: CommanderId,
  pathogenId: string,
): { readonly doses: number; readonly targeted: boolean } {
  const doses = outbreakDoses(state, commanderId);
  if (!holdsProtocol(state, commanderId, pathogenId)) return { doses, targeted: false };
  const share = tuning.survival.lab.value.targetedDoses;
  return { doses: Math.max(1, Math.ceil(doses * share)), targeted: true };
}

/** Doses for a treat-outbreak task: Medpacs by headcount, or the treatment's (targeted if it fits). */
function dosesFor(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreakId: string,
  treatment: string | undefined,
): { readonly doses: number; readonly targeted: boolean } {
  const outbreak = outbreaksOf(state, commanderId).list.find((o) => o.id === outbreakId);
  const pathogen = outbreak === undefined ? undefined : pathogenOf(state, outbreak.pathogenId);
  if (
    treatment === undefined ||
    pathogen === undefined ||
    TREATMENT_FOR[pathogen.type] !== treatment
  ) {
    return { doses: outbreakDoses(state, commanderId), targeted: false };
  }
  return treatmentDoses(state, commanderId, pathogen.id);
}

/** Lowers an outbreak a half-step; below step 1 it's cured. */
export function easeOutbreak(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreakId: string,
  steps: number,
  now: number,
): Outcome & { readonly cured: boolean } {
  const outbreak = outbreaksOf(state, commanderId).list.find((o) => o.id === outbreakId);
  if (outbreak === undefined) return { state, events: [], cured: true };
  const step = outbreak.step - steps;
  if (step < 1) {
    return {
      state: end(state, commanderId, outbreak),
      events: [{ kind: OUTBREAK_TREATED_EVENT, data: { outbreakId, step: 0, cured: true } }],
      cured: true,
    };
  }
  return {
    // The next half-step comes a full half-step after treatment.
    state: place(state, commanderId, { ...outbreak, step, held: false }, now),
    events: [
      {
        kind: OUTBREAK_TREATED_EVENT,
        data: { outbreakId, step, level: levelOf(step), cured: false },
      },
    ],
    cured: false,
  };
}

/** The `treat-outbreak` task kind: Medical spends Medpacs to lower an outbreak a half-step. */
export function treatOutbreakKind(): TaskKind {
  return taskKind({
    id: TREAT_OUTBREAK,
    name: 'Treat Outbreak',
    lead: 'medical',
    params: TreatOutbreakParamsSchema,
    baseDuration: () => tuning.survival.outbreaks.value.treatTime,
    inputs: (state, commanderId, params) => [
      params.treatment === undefined
        ? { kind: STORES_INPUT_KIND, id: MEDPACS, amount: outbreakDoses(state, commanderId) }
        : {
            kind: MEDICINE_INPUT_KIND,
            id: params.treatment,
            amount: dosesFor(state, commanderId, params.outbreakId, params.treatment).doses,
          },
    ],
    check: (state, commanderId, params) => {
      if (!outbreaksOf(state, commanderId).list.some((o) => o.id === params.outbreakId)) {
        return 'There is no such outbreak.';
      }
      const running = state.tasks[commanderId]?.running ?? [];
      const busy = running.some(
        (t) =>
          t.kind === TREAT_OUTBREAK &&
          (t.params as { outbreakId?: unknown }).outbreakId === params.outbreakId,
      );
      if (busy) return 'Medical is treating it already.';
      const t = params.treatment;
      if (
        t !== undefined &&
        !medicineOf(state, commanderId).researched.some((x) => TREATMENT_FOR[x] === t)
      ) {
        return `${TREATMENT_NAMES[t]} aren't researched yet.`;
      }
      return undefined;
    },
    complete: (state, commanderId, task, { now }) => {
      const t = task.params.treatment;
      const outbreak = outbreaksOf(state, commanderId).list.find(
        (o) => o.id === task.params.outbreakId,
      );
      const type =
        outbreak === undefined ? undefined : pathogenOf(state, outbreak.pathogenId)?.type;
      // The matching treatment cures at any level; the wrong one does nothing (0042 80e).
      const matched = t === undefined ? null : type !== undefined && TREATMENT_FOR[type] === t;
      const steps = t === undefined ? 1 : matched === true ? MAX_STEP : 0;
      const eased =
        steps === 0
          ? { state, events: [], cured: outbreak === undefined }
          : easeOutbreak(state, commanderId, task.params.outbreakId, steps, now);
      const left = outbreaksOf(eased.state, commanderId).list.find(
        (o) => o.id === task.params.outbreakId,
      );
      return {
        state: eased.state,
        readouts: {
          outbreakId: task.params.outbreakId,
          cured: eased.cured,
          step: left?.step ?? 0,
          level: left === undefined ? null : levelOf(left.step),
          treatment: t ?? 'medpacs',
          matched,
          targeted:
            matched === true &&
            outbreak !== undefined &&
            holdsProtocol(state, commanderId, outbreak.pathogenId),
        },
        events: eased.events,
      };
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Enclaves (0041 79a)

/**
 * Contact with an Enclave while the crew carries an outbreak may infect them, by the same formula
 * (Enclave contact base × similarity); the Commander's favor with the Enclave drops. A no-op until
 * the Commander has met the Enclave (its favor holder exists).
 */
export function carryToEnclave(
  state: GalaxyState,
  commanderId: CommanderId,
  contact: { readonly enclaveHolderId: string; readonly similarity: number; readonly key: string },
  now: number,
): Outcome & { readonly infected: boolean } {
  const holders = favorOf(state, commanderId).holders;
  const carried = outbreaksOf(state, commanderId).list;
  if (holders[contact.enclaveHolderId] === undefined || carried.length === 0) {
    return { state, events: [], infected: false };
  }
  const o = tuning.survival.outbreaks.value;
  const rng = surveyRng(state, 'enclave-infection', `${commanderId}/${contact.key}/${String(now)}`);
  if (!rng.chance(Math.min(1, o.base.enclave * contact.similarity))) {
    return { state, events: [], infected: false };
  }
  const changed = applyFavorChanges(
    state,
    commanderId,
    [{ holderId: contact.enclaveHolderId, delta: -o.enclaveFavor }],
    { source: 'ambient', reason: 'enclave-infected', now },
  );
  return {
    state: changed.state,
    events: [
      ...changed.events,
      { kind: ENCLAVE_INFECTED_EVENT, data: { enclaveHolderId: contact.enclaveHolderId } },
    ],
    infected: true,
  };
}
