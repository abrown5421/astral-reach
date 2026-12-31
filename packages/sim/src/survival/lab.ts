// The pathogen puzzle (AR-0170; 0078 98d, 0067): a new outbreak starts from an unknown pathogen.
//
// - **Candidates:** the galaxy's pathogens of the outbreak's infection type (the type shows once it
//   strikes, AR-0168), narrowed for free by the symptom it presents and by its exposure source (a
//   candidate must be able to come that way). Their profiles are known; which one it is isn't.
// - **Lab tests** (`lab-test`, Science): culture, stain, sequencing panel and exposure tracing, each
//   ~30–60 minutes and some Medpacs. Each reads one of the pathogen's signatures and rules out the
//   candidates that read differently.
// - **Treatment trial** (`treatment-trial`, Medical): names a candidate. A correct call identifies it
//   and makes a Pathogen Profile (and a Treatment Protocol once its type's treatment is researched):
//   treatment research for the type goes sharply faster and the targeted treatment needs fewer
//   doses. A wrong call costs only the trial's time and doses, and rules that candidate out.
// The baseline (research by type, the standard recipe, Medpacs, standing orders offline) always
// works without it (0078 98d; 0067 P4). Numbers are provisional (Q105).

import { z } from 'zod';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { surveyRng } from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import { MEDPACS, STORES_INPUT_KIND } from './injuries.js';
import { medicineOf } from './medicine.js';
import { LabTestSchema, type LabTest, type Outbreak } from './outbreaks-schema.js';
import { outbreakDoses, outbreaksOf, withOutbreaks } from './outbreaks.js';
import { identifyOutbreaks, makeProfile, makeProtocol } from './pathogen-artifacts.js';
import {
  LAB_TEST_NAMES,
  pathogenTraits,
  type PathogenTraits,
  type Symptom,
} from './pathogen-traits.js';
import { galaxyPathogens, pathogenOf } from './pathogens.js';

export const LAB_TEST = 'lab-test';
export const TREATMENT_TRIAL = 'treatment-trial';
export const PATHOGEN_IDENTIFIED_EVENT = 'pathogen-identified';

/** The symptom an outbreak presents: one of its pathogen's, picked by the seed. */
export function presentingSymptom(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreak: Outbreak,
): Symptom | null {
  const pathogen = pathogenOf(state, outbreak.pathogenId);
  if (pathogen === undefined) return null;
  const rng = surveyRng(
    state,
    'presenting-symptom',
    `${commanderId}/${outbreak.id}/${String(outbreak.startedAt)}`,
  );
  return rng.pick(pathogenTraits(state, pathogen).symptoms);
}

/**
 * The candidate profiles for an outbreak, narrowed for free: the galaxy's pathogens of its type
 * that show its symptom and can come by its source. The true pathogen is always among them.
 */
export function candidates(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreak: Outbreak,
): readonly PathogenTraits[] {
  const pathogen = pathogenOf(state, outbreak.pathogenId);
  if (pathogen === undefined) return [];
  const symptom = presentingSymptom(state, commanderId, outbreak);
  const truth = pathogenTraits(state, pathogen);
  // Exposure only picks pathogens that can come by the source; a pathogen placed some other way
  // (a fallback, or a test) leaves the source out of it rather than rule the truth out.
  const bySource = truth.spreadsBy.includes(outbreak.source);
  return galaxyPathogens(state)
    .filter((p) => p.type === pathogen.type)
    .map((p) => pathogenTraits(state, p))
    .filter(
      (t) =>
        (symptom === null || t.symptoms.includes(symptom)) &&
        (!bySource || t.spreadsBy.includes(outbreak.source)),
    );
}

/** The candidates the lab hasn't ruled out yet: just the pathogen once identified. */
export function remainingCandidates(
  state: GalaxyState,
  commanderId: CommanderId,
  outbreak: Outbreak,
): readonly string[] {
  if (outbreak.lab.identified) return [outbreak.pathogenId];
  const results = outbreak.lab.results;
  return candidates(state, commanderId, outbreak)
    .filter(
      (t) =>
        !outbreak.lab.ruledOut.includes(t.pathogenId) &&
        Object.entries(results).every(([test, result]) => t.signatures[test as LabTest] === result),
    )
    .map((t) => t.pathogenId);
}

function outbreakById(state: GalaxyState, commanderId: CommanderId, id: string) {
  return outbreaksOf(state, commanderId).list.find((o) => o.id === id);
}

function withOutbreak(state: GalaxyState, commanderId: CommanderId, outbreak: Outbreak) {
  const own = outbreaksOf(state, commanderId);
  return withOutbreaks(state, commanderId, {
    ...own,
    list: own.list.map((o) => (o.id === outbreak.id ? outbreak : o)),
  });
}

function running(state: GalaxyState, commanderId: CommanderId, kind: string) {
  return (state.tasks[commanderId]?.running ?? []).filter((t) => t.kind === kind);
}

/** Why the lab can't work on an outbreak, or undefined. */
function labProblem(state: GalaxyState, commanderId: CommanderId, outbreakId: string) {
  const outbreak = outbreakById(state, commanderId, outbreakId);
  if (outbreak === undefined) return 'There is no such outbreak.';
  if (outbreak.lab.identified) return 'Its pathogen is identified already.';
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// Lab tests

export const LabTestParamsSchema = z.strictObject({
  outbreakId: z.string().min(1),
  test: LabTestSchema,
});

/** The `lab-test` task kind: Science reads one of an outbreak's pathogen signatures. */
export function labTestKind(): TaskKind {
  const tests = () => tuning.survival.lab.value.tests;
  return taskKind({
    id: LAB_TEST,
    name: 'Lab Test',
    lead: 'science',
    params: LabTestParamsSchema,
    baseDuration: (params) => tests()[params.test].time,
    inputs: (_state, _commanderId, params) => {
      const medpacs = tests()[params.test].medpacs;
      return medpacs > 0 ? [{ kind: STORES_INPUT_KIND, id: MEDPACS, amount: medpacs }] : [];
    },
    check: (state, commanderId, params) => {
      const problem = labProblem(state, commanderId, params.outbreakId);
      if (problem !== undefined) return problem;
      const name = LAB_TEST_NAMES[params.test];
      const outbreak = outbreakById(state, commanderId, params.outbreakId);
      if (outbreak?.lab.results[params.test] !== undefined) return `The ${name} is done already.`;
      const busy = running(state, commanderId, LAB_TEST).some((t) => {
        const p = t.params as { outbreakId?: unknown; test?: unknown };
        return p.outbreakId === params.outbreakId && p.test === params.test;
      });
      return busy ? `Science is running the ${name} already.` : undefined;
    },
    complete: (state, commanderId, task) => {
      const { outbreakId, test } = task.params;
      const outbreak = outbreakById(state, commanderId, outbreakId);
      const pathogen = outbreak === undefined ? undefined : pathogenOf(state, outbreak.pathogenId);
      // Cured or cleared up meanwhile: the samples are gone.
      if (outbreak === undefined || pathogen === undefined) {
        return { state, readouts: { outbreakId, test, result: null, remaining: [], ruledOut: [] } };
      }
      const result = pathogenTraits(state, pathogen).signatures[test];
      const before = remainingCandidates(state, commanderId, outbreak);
      const updated = {
        ...outbreak,
        lab: { ...outbreak.lab, results: { ...outbreak.lab.results, [test]: result } },
      };
      const next = withOutbreak(state, commanderId, updated);
      const remaining = remainingCandidates(next, commanderId, updated);
      return {
        state: next,
        readouts: {
          outbreakId,
          test,
          result,
          remaining,
          ruledOut: before.filter((id) => !remaining.includes(id)),
        },
      };
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Treatment trial: naming the pathogen

export const TreatmentTrialParamsSchema = z.strictObject({
  outbreakId: z.string().min(1),
  /** The candidate named. */
  pathogenId: z.string().min(1),
});

/** A trial's doses: a share of a treatment's. */
export function trialDoses(state: GalaxyState, commanderId: CommanderId): number {
  const share = tuning.survival.lab.value.trial.doseShare;
  return Math.max(1, Math.ceil(outbreakDoses(state, commanderId) * share));
}

/** The `treatment-trial` task kind: Medical names the pathogen by treating for it. */
export function treatmentTrialKind(): TaskKind {
  return taskKind({
    id: TREATMENT_TRIAL,
    name: 'Treatment Trial',
    lead: 'medical',
    params: TreatmentTrialParamsSchema,
    baseDuration: () => tuning.survival.lab.value.trial.time,
    inputs: (state, commanderId) => [
      { kind: STORES_INPUT_KIND, id: MEDPACS, amount: trialDoses(state, commanderId) },
    ],
    check: (state, commanderId, params) => {
      const problem = labProblem(state, commanderId, params.outbreakId);
      if (problem !== undefined) return problem;
      const outbreak = outbreakById(state, commanderId, params.outbreakId) as Outbreak;
      if (
        !candidates(state, commanderId, outbreak).some((t) => t.pathogenId === params.pathogenId)
      ) {
        return `${params.pathogenId} isn't one of the candidates.`;
      }
      if (outbreak.lab.ruledOut.includes(params.pathogenId)) {
        return `${params.pathogenId} is ruled out already.`;
      }
      const busy = running(state, commanderId, TREATMENT_TRIAL).some(
        (t) => (t.params as { outbreakId?: unknown }).outbreakId === params.outbreakId,
      );
      return busy ? 'Medical is running a trial on it already.' : undefined;
    },
    complete: (state, commanderId, task, { now }) => {
      const { outbreakId, pathogenId } = task.params;
      const outbreak = outbreakById(state, commanderId, outbreakId);
      const pathogen = outbreak === undefined ? undefined : pathogenOf(state, outbreak.pathogenId);
      if (outbreak === undefined || pathogen === undefined) {
        return {
          state,
          readouts: {
            outbreakId,
            pathogenId,
            correct: null,
            remaining: [],
            profile: null,
            protocol: null,
          },
        };
      }
      if (outbreak.lab.identified || pathogenId !== pathogen.id) {
        const wrong = pathogenId !== pathogen.id;
        const updated = wrong
          ? {
              ...outbreak,
              lab: {
                ...outbreak.lab,
                ruledOut: [...new Set([...outbreak.lab.ruledOut, pathogenId])],
              },
            }
          : outbreak;
        const next = withOutbreak(state, commanderId, updated);
        return {
          state: next,
          readouts: {
            outbreakId,
            pathogenId,
            correct: !wrong,
            remaining: remainingCandidates(next, commanderId, updated),
            profile: null,
            protocol: null,
          },
        };
      }
      // Named: every outbreak of it is known now, and the artifacts are made.
      const named = { pathogenId: pathogen.id, type: pathogen.type };
      const profiled = makeProfile(
        identifyOutbreaks(state, commanderId, pathogen.id),
        commanderId,
        named,
        now,
      );
      const researched = medicineOf(profiled.state, commanderId).researched.includes(pathogen.type);
      const protocol = researched
        ? makeProtocol(profiled.state, commanderId, named, TREATMENT_TRIAL, now)
        : { state: profiled.state, artifactId: null };
      return {
        state: protocol.state,
        readouts: {
          outbreakId,
          pathogenId,
          correct: true,
          remaining: [pathogen.id],
          profile: profiled.artifactId,
          protocol: protocol.artifactId,
        },
        events: [
          {
            kind: PATHOGEN_IDENTIFIED_EVENT,
            data: {
              outbreakId,
              pathogenId,
              type: pathogen.type,
              profile: profiled.artifactId,
              protocol: protocol.artifactId,
            },
          },
        ],
      };
    },
  });
}
