// The manifest view part (AR-0163; 0047 77e): what the vessel arrived with, one of the first
// screens a Commander sees, and the ship stores as they stand.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { materialName } from '../materials/index.js';
import { viewPart } from '../views/index.js';
import { cryoPerMonth, nextUpkeepAt, nt7RunsOutAt } from './cryo.js';
import { awakeHeadcount, foodAt, foodRate, foodRunsOutAt } from './food.js';
import { injuriesOf } from './injuries.js';
import { medicineOf } from './medicine.js';
import { CommanderMedicineSchema } from './medicine-schema.js';
import { INFECTION_TYPES, pathogenOf } from './pathogens.js';
import { levelOf, outbreakOutputLoss, outbreaksOf, SEVERITY_LEVELS } from './outbreaks.js';
import { candidates, presentingSymptom, remainingCandidates } from './lab.js';
import { LabTestSchema } from './outbreaks-schema.js';
import { InjurySchema } from './injuries-schema.js';
import { passengersOf } from './passengers.js';
import { manifestValue, startingManifest, storesOf } from './manifest.js';

const StoresSchema = z.strictObject({
  food: z.number().min(0),
  water: z.number().min(0),
  oxygen: z.number().min(0),
  nitrogen: z.number().min(0),
  medpacs: z.number().int().min(0),
  credits: z.number().min(0),
});

export const ManifestPartSchema = z.strictObject({
  /** The vessel's kit as it arrived. */
  starting: z.strictObject({
    crew: z.number().int().min(0),
    passengers: z.number().int().min(0),
    ...StoresSchema.shape,
    nt7: z.number().min(0),
    nt8: z.number().min(0),
    nt9: z.number().min(0),
    cargo: z.array(z.strictObject({ material: z.string(), name: z.string(), kg: z.number() })),
    /** The kit's total value in A.R.I. Credits: the same for every vessel (0047 77d). */
    value: z.number(),
  }),
  /** The ship stores now. */
  stores: StoresSchema,
  /** The food clock (AR-0164). */
  food: z.strictObject({
    /** Everyone awake, eating. */
    awake: z.number().int().min(0),
    /** kg eaten per game year at the current headcount and policy. */
    perYear: z.number().min(0),
    /** When the food runs out at this rate (epoch ms); null if no one is eating. */
    runsOutAt: z.number().int().nullable(),
    rationing: z.boolean(),
  }),
  /** Injured crew, out of their departments until they heal (AR-0167). */
  injuries: z.array(InjurySchema.omit({ timerId: true })),
  /** Outbreaks among the crew; the pathogen stays unknown until identified (AR-0168, AR-0170). */
  outbreaks: z.array(
    z.strictObject({
      id: z.string(),
      /** Its infection type, known once it strikes; the pathogen itself stays unknown (AR-0170). */
      type: z.enum(INFECTION_TYPES),
      step: z.number().int(),
      level: z.enum(SEVERITY_LEVELS),
      source: z.string(),
      startedAt: z.number().int(),
      held: z.boolean(),
      changesAt: z.number().int(),
      /** The symptom it presents: free to see (AR-0170). */
      symptom: z.string().nullable(),
      /** The pathogen, once identified (a treatment trial or a Pathogen Profile); null till then. */
      pathogenId: z.string().nullable(),
      /** The pathogen puzzle (AR-0170): what the lab has read, and the candidate profiles. */
      lab: z.strictObject({
        results: z.partialRecord(LabTestSchema, z.string()),
        ruledOut: z.array(z.string()),
        candidates: z.array(
          z.strictObject({
            pathogenId: z.string(),
            symptoms: z.array(z.string()),
            spreadsBy: z.array(z.string()),
            signatures: z.record(LabTestSchema, z.string()),
          }),
        ),
        remaining: z.array(z.string()),
      }),
    }),
  ),
  /** The share of output the worst outbreak costs every department. */
  outputLoss: z.number().min(0).max(1),
  /** Medicine: researched treatments, resistance and doses in stock (AR-0169). */
  medicine: CommanderMedicineSchema,
  /** The passengers and the NT-7 clock (AR-0165). */
  passengers: z.strictObject({
    cryo: z.number().int().min(0),
    awake: z.number().int().min(0),
    /** The standing wake order: how many to wake each game month when food covers them. */
    wakeOrder: z.number().int().min(0),
    /** kg of NT-7 a game month for everyone asleep. */
    nt7PerMonth: z.number().min(0),
    /** When the cryo bay next takes its month of NT-7 (epoch ms), or null if no one is asleep. */
    nextUpkeepAt: z.number().int().nullable(),
    /** When the NT-7 stops covering everyone asleep (epoch ms), or null if no one is asleep. */
    nt7RunsOutAt: z.number().int().nullable(),
  }),
});
export type ManifestPart = z.infer<typeof ManifestPartSchema>;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function manifestPart(state: GalaxyState, commanderId: string): ManifestPart {
  const kit = startingManifest(state, commanderId);
  const now = state.advancedTo;
  const { water, oxygen, nitrogen, medpacs, credits, rationing } = storesOf(state, commanderId);
  const food = Math.round(foodAt(state, commanderId, now) * 100) / 100;
  const runsOut = foodRunsOutAt(state, commanderId);
  const passengers = passengersOf(state, commanderId);
  return {
    starting: {
      crew: kit.crew,
      passengers: kit.passengers,
      food: kit.food,
      ...kit.tanks,
      medpacs: kit.medpacs,
      credits: kit.credits,
      nt7: kit.nt7,
      nt8: kit.nt8,
      nt9: kit.nt9,
      cargo: Object.entries(kit.cargo).map(([material, kg]) => ({
        material,
        name: materialName(material),
        kg,
      })),
      value: round2(manifestValue(kit)),
    },
    stores: { food, water, oxygen, nitrogen, medpacs, credits },
    food: {
      awake: awakeHeadcount(state, commanderId),
      perYear: foodRate(state, commanderId),
      runsOutAt: runsOut === null ? null : Math.max(runsOut, now),
      rationing,
    },
    injuries: injuriesOf(state, commanderId).list.map(
      ({ id, department, count, severity, cause, treated, changesAt }) => ({
        id,
        department,
        count,
        severity,
        cause,
        treated,
        changesAt,
      }),
    ),
    outbreaks: outbreaksOf(state, commanderId).list.map((o) => ({
      id: o.id,
      type: pathogenOf(state, o.pathogenId)?.type ?? 'viral',
      step: o.step,
      level: levelOf(o.step),
      source: o.source,
      startedAt: o.startedAt,
      held: o.held,
      changesAt: o.changesAt,
      symptom: presentingSymptom(state, commanderId, o),
      pathogenId: o.lab.identified ? o.pathogenId : null,
      lab: {
        results: o.lab.results,
        ruledOut: o.lab.ruledOut,
        candidates: candidates(state, commanderId, o).map((t) => ({
          pathogenId: t.pathogenId,
          symptoms: [...t.symptoms],
          spreadsBy: [...t.spreadsBy],
          signatures: { ...t.signatures },
        })),
        remaining: [...remainingCandidates(state, commanderId, o)],
      },
    })),
    outputLoss: outbreakOutputLoss(state, commanderId),
    medicine: medicineOf(state, commanderId),
    passengers: {
      ...passengers,
      nt7PerMonth: Math.round(passengers.cryo * cryoPerMonth() * 1e4) / 1e4,
      nextUpkeepAt: nextUpkeepAt(state, commanderId),
      nt7RunsOutAt: nt7RunsOutAt(state, commanderId, now),
    },
  };
}

export const manifestViewPart = viewPart(ManifestPartSchema, (state, commanderId) =>
  manifestPart(state, commanderId),
);
