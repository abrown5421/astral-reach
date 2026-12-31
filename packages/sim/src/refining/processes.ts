// Processes and production (AR-0159; 0060 40a, R2, R3, R7, 40b, 40e, 0078): a good set of
// refinery settings becomes a **Process**, a saved, tradeable artifact the player just runs.
//
// - `save-process` keeps settings the Commander has test-batched as a Process for a behavior. It's
//   named with its variant: the kind of peak those settings sit on (high-yield, fast, clean,
//   dirty), or "Rough" when they sit on none of that behavior's.
// - The **A.R.I. Standard Protocols** come with every vessel and always work, so refining never
//   blocks progress: decent for NT-7 and NT-8, about 3× the ore of a good Process for NT-9 and
//   slower (R3). They're built in, not stored.
// - `run-process` (Mining and Refining) runs a Process on a batch of ore from the hold: bigger
//   batches at higher levels, NT-9 slowest (40e). A saved Process refines through the galaxy's
//   landscape, byproducts and all; the Standard Protocols make only their behavior. A standing
//   order (`repeat`) queues the next run as each ends, until the ore runs short.
// - Enclaves that know NT-9 teach or trade their Processes through `teachProcess` (E27, E28).

import { z } from 'zod';
import { artifactsOf, makeArtifact } from '../artifacts/artifacts.js';
import { ProcessPayloadSchema, type ProcessPayload } from '../artifacts/payloads.js';
import { artifactKind, createArtifactRegistry } from '../artifacts/registry.js';
import type { Artifact } from '../artifacts/schema.js';
import { defineCommand, reject } from '../commands/index.js';
import {
  departmentsOf,
  queueLength,
  queueOf,
  taskKind,
  tasksOf,
  withTasks,
  type QueuedTask,
  type TaskKind,
} from '../departments/index.js';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { gradedOre, MATERIAL_INPUT_KIND } from '../materials/index.js';
import {
  addNutrillium,
  behaviorLabel,
  NO_NUTRILLIUM_HOOKS,
  NutrilliumIdSchema,
  type NutrilliumHooks,
  type NutrilliumId,
} from '../nutrillium/index.js';
import { ORE_GRADES, type OreGrade } from '../space/index.js';
import type { GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { landscapeOf } from './galaxy-landscape.js';
import { refine, SettingsSchema, type ProcessVariant, type Settings } from './landscape.js';
import { incidentChance, refineryOf } from './test-batch.js';

const VARIANT_NAMES: Readonly<Record<ProcessVariant, string>> = {
  'high-yield': 'High-Yield',
  fast: 'Fast',
  clean: 'Clean',
  dirty: 'Dirty',
};

/** A Process's name, from its behavior and variant (0060 40a). */
export function processName(behavior: NutrilliumId, variant: ProcessVariant | null): string {
  return `${variant === null ? 'Rough' : VARIANT_NAMES[variant]} ${behaviorLabel(behavior)} Process`;
}

/** The Process artifact kind (0078): knowledge, copied on transfer and kept through succession. */
export const processKind = artifactKind<ProcessPayload>({
  kind: 'process',
  payload: ProcessPayloadSchema,
  title: (p) => processName(p.behavior, p.variant),
});

export const REFINING_ARTIFACT_KINDS = [processKind] as const;
const registry = createArtifactRegistry(REFINING_ARTIFACT_KINDS);

/** The behaviors the A.R.I. Standard Protocols cover. */
export const STANDARD_BEHAVIORS = ['nt-7', 'nt-8', 'nt-9'] as const;
export type StandardBehavior = (typeof STANDARD_BEHAVIORS)[number];

/** A Standard Protocol's ID (`standard-nt-9`): built in, not stored. */
export const standardProtocolId = (behavior: StandardBehavior) => `standard-${behavior}`;

/** A Process the Commander can run: one of theirs, or a Standard Protocol. */
export interface RunnableProcess {
  readonly id: string;
  readonly name: string;
  readonly behavior: NutrilliumId;
  readonly variant: ProcessVariant | null;
  /** Null for the Standard Protocols, which don't work through the landscape. */
  readonly settings: Settings | null;
  readonly standard: boolean;
}

const standardProtocol = (behavior: StandardBehavior): RunnableProcess => ({
  id: standardProtocolId(behavior),
  name: `A.R.I. Standard Protocol: ${behaviorLabel(behavior)}`,
  behavior,
  variant: null,
  settings: null,
  standard: true,
});

const fromArtifact = (a: Artifact): RunnableProcess => {
  const p = a.payload as ProcessPayload;
  return {
    id: a.id,
    name: processName(p.behavior, p.variant),
    behavior: p.behavior,
    variant: p.variant,
    settings: p.settings,
    standard: false,
  };
};

/** Every Process a Commander can run: the Standard Protocols, then theirs, oldest first. */
export function processesOf(state: GalaxyState, commanderId: string): RunnableProcess[] {
  return [
    ...STANDARD_BEHAVIORS.map(standardProtocol),
    ...artifactsOf(state, commanderId)
      .filter((a) => a.kind === 'process')
      .map(fromArtifact),
  ];
}

export function processById(
  state: GalaxyState,
  commanderId: string,
  id: string,
): RunnableProcess | undefined {
  return processesOf(state, commanderId).find((p) => p.id === id);
}

/** The variant of the peak settings sit on for a behavior, or null on none of its peaks. */
export function variantAt(
  state: GalaxyState,
  settings: Settings,
  behavior: NutrilliumId,
): ProcessVariant | null {
  const { peak } = refine(landscapeOf(state), settings, 1, 'standard');
  const strongEnough = tuning.refining.landscape.value.peakThreshold;
  return peak !== null && peak.behavior === behavior && peak.strength >= strongEnough
    ? peak.variant
    : null;
}

const sameSettings = (a: Settings, b: Settings) =>
  a.temperature === b.temperature &&
  a.fieldStrength === b.fieldStrength &&
  a.gravityGradient === b.gravityGradient;

/** Why settings can't be saved as a Process for a behavior, or undefined if they can. */
export function saveProblem(
  state: GalaxyState,
  commanderId: string,
  settings: Settings,
  behavior: NutrilliumId,
): string | undefined {
  if (!refineryOf(state, commanderId).tests.some((t) => sameSettings(t.settings, settings))) {
    return 'Run a test batch at these settings first.';
  }
  if (
    processesOf(state, commanderId).some(
      (p) => p.behavior === behavior && p.settings !== null && sameSettings(p.settings, settings),
    )
  ) {
    return `You already have a ${behaviorLabel(behavior)} Process at these settings.`;
  }
  return undefined;
}

/** Makes a Process artifact for its owner (saved from their tests, or taught them). */
function withProcess(
  state: GalaxyState,
  owner: string,
  settings: Settings,
  behavior: NutrilliumId,
  activity: string,
  now: number,
) {
  return makeArtifact(state, registry, {
    kind: 'process',
    owner,
    payload: { behavior, variant: variantAt(state, settings, behavior), settings },
    activity,
    now,
  });
}

/** `save-process`: keeps test-batched settings as a Process for a behavior (0060 40a). */
export const saveProcess = defineCommand(
  'save-process',
  { settings: SettingsSchema, behavior: NutrilliumIdSchema },
  (state, { settings, behavior }, { commanderId, now }) => {
    const problem = saveProblem(state, commanderId, settings, behavior);
    if (problem !== undefined) return reject('NOT_ALLOWED', problem);
    const made = withProcess(state, commanderId, settings, behavior, 'test-batch', now);
    const process = fromArtifact(made.artifact);
    return {
      state: made.state,
      events: [
        {
          kind: 'process-saved',
          data: { artifactId: process.id, name: process.name, behavior, variant: process.variant },
        },
      ],
    };
  },
);

/**
 * The hook Enclaves that know NT-9 use to teach or sell a Process (0060 R2; E27, E28): the
 * receiver gets a Process at the given settings. Copying one Commander's Process to another is
 * `copyArtifact`.
 */
export function teachProcess(
  state: GalaxyState,
  to: string,
  settings: Settings,
  behavior: NutrilliumId,
  now: number,
): { readonly state: GalaxyState; readonly artifact: Artifact } {
  return withProcess(state, to, settings, behavior, 'taught', now);
}

export const RUN_PROCESS = 'run-process';

export const RunProcessParamsSchema = z.strictObject({
  /** A Process artifact's ID, or a Standard Protocol's (`standard-nt-9`). */
  process: z.string().min(1),
  /** kg of ore. */
  ore: z.number().positive(),
  grade: z.enum(ORE_GRADES).default('standard'),
  /** A standing order: queue the next run as each ends, until the ore runs short. */
  repeat: z.boolean().default(false),
});
export type RunProcessParams = z.output<typeof RunProcessParamsSchema>;

const levelOf = (state: GalaxyState, commanderId: string) =>
  departmentsOf(state, commanderId)?.['mining-and-refining'].level ?? 1;

/** The most ore one production run takes on the vessel at a department level (40e, 40f). */
export function batchLimit(level: number): number {
  const p = tuning.refining.production.value;
  return p.batch * (1 + p.perLevel * Math.max(0, level - 1));
}

const isStandard = (b: NutrilliumId): b is StandardBehavior =>
  (STANDARD_BEHAVIORS as readonly string[]).includes(b);

/** How long a run of a Process takes, before department factors (40e: NT-9 slowest). */
export function runTime(state: GalaxyState, process: RunnableProcess): GameDuration {
  const p = tuning.refining.production.value;
  const base = p.time[isStandard(process.behavior) ? process.behavior : 'unstable'];
  const factor =
    process.settings === null
      ? tuning.refining.standard.value.timeFactor[process.behavior as StandardBehavior]
      : refine(landscapeOf(state), process.settings, 1, 'standard').timeFactor;
  return (base * factor) as GameDuration;
}

/** kg of its behavior a Standard Protocol makes from some ore (R3). */
export function standardYield(behavior: StandardBehavior, ore: number, grade: OreGrade): number {
  const orePer = tuning.refining.standard.value.orePer[behavior];
  return ore / tuning.refining.gradeOre.value[grade] / orePer;
}

/** What a run would make: kg by behavior (the Standard Protocols make only theirs). */
export function runOutput(
  state: GalaxyState,
  process: RunnableProcess,
  ore: number,
  grade: OreGrade,
): { behavior: NutrilliumId; kg: number }[] {
  if (process.settings === null) {
    return [
      {
        behavior: process.behavior,
        kg: standardYield(process.behavior as StandardBehavior, ore, grade),
      },
    ];
  }
  return refine(landscapeOf(state), process.settings, ore, grade)
    .spectrum.filter((l) => l.kg > 0)
    .map((l) => ({ behavior: l.behavior, kg: l.kg }));
}

/** Why a Process can't run now, or undefined if it can. */
export function runProblem(
  state: GalaxyState,
  commanderId: string,
  params: RunProcessParams,
): string | undefined {
  if (processById(state, commanderId, params.process) === undefined) return 'No such Process.';
  const most = batchLimit(levelOf(state, commanderId));
  if (params.ore > most) {
    return `The refinery takes at most ${String(round3(most))} kg of ore a run.`;
  }
  return undefined;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Queues the next run of a standing order at the front of the department's queue. */
function requeue(state: GalaxyState, commanderId: string, params: RunProcessParams, now: number) {
  const tasks = tasksOf(state, commanderId);
  if (queueOf(tasks, 'mining-and-refining').length >= queueLength()) return state;
  const made = nextId(state, 'task');
  const queued: QueuedTask = {
    id: made.id,
    kind: RUN_PROCESS,
    lead: 'mining-and-refining',
    support: null,
    params,
    queuedAt: now,
  };
  const after = tasksOf(made.state, commanderId);
  return withTasks(made.state, commanderId, { ...after, queued: [queued, ...after.queued] });
}

/** The `run-process` task kind: a production run of a Process on ore from the hold. */
export function runProcessKind(hooks: NutrilliumHooks = NO_NUTRILLIUM_HOOKS): TaskKind {
  return taskKind({
    id: RUN_PROCESS,
    name: 'Run Process',
    lead: 'mining-and-refining',
    params: RunProcessParamsSchema,
    baseDuration: (params, state, commanderId) => {
      const process = processById(state, commanderId, params.process);
      return process === undefined
        ? tuning.refining.production.value.time['nt-7']
        : runTime(state, process);
    },
    inputs: (_state, _commanderId, params) => [
      { kind: MATERIAL_INPUT_KIND, id: gradedOre(params.grade), amount: params.ore },
    ],
    check: (state, commanderId, params) => runProblem(state, commanderId, params),
    complete: (state, commanderId, task, { now, rng }) => {
      const params = task.params;
      const process = processById(state, commanderId, params.process);
      if (process === undefined) return { state, readouts: { kg: 0, reason: 'No such Process.' } };
      // Known Processes are steadier than test batches; A.R.I.'s protocols never flare (40h).
      const edge =
        process.settings === null
          ? 0
          : refine(landscapeOf(state), process.settings, 1, 'standard').edgeness;
      const chance = process.standard
        ? 0
        : incidentChance(levelOf(state, commanderId), edge, process.behavior) *
          tuning.refining.production.value.incidentShare;
      const incident = rng.chance(chance);
      const injuries = incident && rng.chance(tuning.refining.incidents.value.injuryChance) ? 1 : 0;
      let next = state;
      let vented = 0;
      const made = incident ? [] : runOutput(state, process, params.ore, params.grade);
      for (const line of made) {
        const added = addNutrillium(next, commanderId, line.behavior, line.kg, now, {
          byproduct: line.behavior !== process.behavior,
        });
        next = added.state;
        vented += added.vented;
      }
      if (injuries > 0) next = hooks.injured(next, commanderId, injuries, now);
      if (params.repeat) next = requeue(next, commanderId, params, now);
      const target = made.find((l) => l.behavior === process.behavior)?.kg ?? 0;
      return {
        state: next,
        readouts: {
          process: process.name,
          behavior: process.behavior,
          ore: params.ore,
          kg: round3(target),
          byproducts: made
            .filter((l) => l.behavior !== process.behavior)
            .map((l) => ({ behavior: l.behavior, kg: round3(l.kg) })),
          vented: round3(vented),
          incident: incident
            ? injuries > 0
              ? 'The run flared and was lost; one crew member was hurt.'
              : 'The run flared and was lost. No one was hurt.'
            : null,
          injuries,
          repeat: params.repeat,
        },
      };
    },
  });
}
