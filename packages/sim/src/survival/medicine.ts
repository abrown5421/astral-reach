// Treatments, medical supplies and resistance (AR-0169; 0040, 0041 79f–79i, 0042 80e–80f, 0062 92f,
// 0074).
//
// - **Research** (`research-treatment`, Medical with Science): once a milestone makes it possible
//   and an infection type has struck the crew (samples), Medical and Science research its matching
//   treatment. Until then only Medpacs work against that type (0041 79f).
// - **Supplies** (`make-medical-supplies`, Medical): Medpacs from common materials (water, carbon,
//   polymers) into the ship stores; Antivirals, Antibacterials and Antifungals, once researched,
//   from common materials and a biological ingredient: Medical Extracts (rendered from Fauna Harvest
//   or Plant Biomass, the A.R.I. standard), or Solace Lichen for the better version, more doses a
//   batch (0074).
// - **Resistance** (`build-resistance`, Medical): five levels per infection type, civilization-wide
//   and permanent. Each level lowers the chance an exposure starts an outbreak and its starting
//   severity: 15%, 30%, 45%, 60%, 75%, never full immunity (0042 80f).
// - **Standing medical orders** (0041 79i, 0062 92f): while the Commander is away, Medical treats
//   each outbreak at every half-step from stock: the matching treatment if researched and in stock
//   (a cure), else Medpacs (a half-step down), crafting Medpacs from the hold's common materials when
//   the stores run out. Numbers are provisional (Q95).

import { z } from 'zod';
import { taskKind, type TaskInputKind, type TaskKind } from '../departments/tasks.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { materialInputs } from '../materials/input.js';
import { cargoAmount, takeCargo } from '../materials/stockpile.js';
import { currentMilestone } from '../milestones/engine.js';
import type { GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { storesOf, withStores } from './manifest.js';
import type { CommanderMedicine } from './medicine-schema.js';
import { makeProtocol, profiledPathogens } from './pathogen-artifacts.js';
import { INFECTION_TYPES, type InfectionType } from './pathogens.js';

export const RESEARCH_TREATMENT = 'research-treatment';
export const BUILD_RESISTANCE = 'build-resistance';
export const MAKE_MEDICAL_SUPPLIES = 'make-medical-supplies';
/** The task input kind for treatment doses in stock. */
export const MEDICINE_INPUT_KIND = 'medicine';

export const TREATMENTS = ['antiviral', 'antibacterial', 'antifungal'] as const;
export type Treatment = (typeof TREATMENTS)[number];
export const TreatmentSchema = z.enum(TREATMENTS);

/** The treatment that matches each infection type. */
export const TREATMENT_FOR: Readonly<Record<InfectionType, Treatment>> = Object.freeze({
  viral: 'antiviral',
  bacterial: 'antibacterial',
  fungal: 'antifungal',
});

export const TREATMENT_NAMES: Readonly<Record<Treatment, string>> = Object.freeze({
  antiviral: 'Antivirals',
  antibacterial: 'Antibacterials',
  antifungal: 'Antifungals',
});

export const SUPPLIES = ['medpac', ...TREATMENTS] as const;
export type Supply = (typeof SUPPLIES)[number];

const EMPTY: CommanderMedicine = {
  seen: [],
  researched: [],
  resistance: { viral: 0, bacterial: 0, fungal: 0 },
  supplies: { antiviral: 0, antibacterial: 0, antifungal: 0 },
};

/** A Commander's medicine (nothing researched or resisted if nothing is stored). */
export function medicineOf(state: GalaxyState, commanderId: CommanderId): CommanderMedicine {
  return state.medicine[commanderId] ?? EMPTY;
}

export function withMedicine(
  state: GalaxyState,
  commanderId: CommanderId,
  medicine: CommanderMedicine,
): GalaxyState {
  return { ...state, medicine: { ...state.medicine, [commanderId]: medicine } };
}

/** Records that an infection type has struck: Medical has samples to research it (0041 79f). */
export function noteSeen(state: GalaxyState, commanderId: CommanderId, type: InfectionType) {
  const m = medicineOf(state, commanderId);
  if (m.seen.includes(type)) return state;
  const seen = INFECTION_TYPES.filter((t) => t === type || m.seen.includes(t));
  return withMedicine(state, commanderId, { ...m, seen });
}

/** How much resistance lowers the chance and starting severity of an infection type (0042 80f). */
export function resistanceReduction(
  state: GalaxyState,
  commanderId: CommanderId,
  type: InfectionType,
): number {
  const level = medicineOf(state, commanderId).resistance[type];
  return level === 0 ? 0 : (tuning.survival.medicine.value.resistance[level - 1] ?? 0);
}

/** Whether the matching treatment for an infection type is researched. */
export function researched(state: GalaxyState, commanderId: CommanderId, type: InfectionType) {
  return medicineOf(state, commanderId).researched.includes(type);
}

/** Treatment doses as task inputs. */
export const MEDICINE_INPUT: TaskInputKind = {
  available: (state, commanderId, id) =>
    (TREATMENTS as readonly string[]).includes(id)
      ? medicineOf(state, commanderId).supplies[id as Treatment]
      : 0,
  take: (state, commanderId, id, amount) => changeSupply(state, commanderId, id, -amount),
  give: (state, commanderId, id, amount) => changeSupply(state, commanderId, id, amount),
  label: (id) => TREATMENT_NAMES[id as Treatment] ?? id,
};

function changeSupply(state: GalaxyState, commanderId: CommanderId, id: string, by: number) {
  if (!(TREATMENTS as readonly string[]).includes(id)) throw new Error(`No treatment ${id}.`);
  const m = medicineOf(state, commanderId);
  const supplies = { ...m.supplies, [id]: m.supplies[id as Treatment] + by };
  return withMedicine(state, commanderId, { ...m, supplies });
}

// ---------------------------------------------------------------------------------------------
// Research

const TypeParamsSchema = z.strictObject({ type: z.enum(INFECTION_TYPES) });

/** Why research on an infection type can't start now, or undefined. */
export function researchProblem(
  state: GalaxyState,
  commanderId: CommanderId,
  type: InfectionType,
): string | undefined {
  const m = medicineOf(state, commanderId);
  const name = TREATMENT_NAMES[TREATMENT_FOR[type]];
  if (m.researched.includes(type)) return `${name} are researched already.`;
  const needed = tuning.survival.medicine.value.researchMilestone;
  if (currentMilestone(state, commanderId) < needed) {
    return `Research into ${name} opens at milestone ${String(needed)}.`;
  }
  if (!m.seen.includes(type)) {
    return `Research needs samples: no ${type} infection has struck the crew yet.`;
  }
  return undefined;
}

/** The `research-treatment` task kind: Medical and Science research an infection type's cure. */
export function researchTreatmentKind(): TaskKind {
  return taskKind({
    id: RESEARCH_TREATMENT,
    name: 'Treatment Research',
    lead: 'medical',
    support: 'science',
    params: TypeParamsSchema,
    // An identified pathogen of the type cuts the research sharply (0078 98d, AR-0170).
    baseDuration: (params, state, commanderId) => {
      const time = tuning.survival.medicine.value.researchTime;
      const known = profiledPathogens(state, commanderId, params.type).length > 0;
      return known ? ((time * tuning.survival.lab.value.identifiedResearch) as GameDuration) : time;
    },
    check: (state, commanderId, params) => researchProblem(state, commanderId, params.type),
    complete: (state, commanderId, task, { now }) => {
      const m = medicineOf(state, commanderId);
      const type = task.params.type;
      let next = m.researched.includes(type)
        ? state
        : withMedicine(state, commanderId, {
            ...m,
            researched: INFECTION_TYPES.filter((t) => t === type || m.researched.includes(t)),
          });
      // Each identified pathogen of the type gets its targeted treatment (AR-0170).
      const protocols: string[] = [];
      for (const pathogen of profiledPathogens(next, commanderId, type)) {
        const made = makeProtocol(next, commanderId, pathogen, RESEARCH_TREATMENT, now);
        next = made.state;
        if (made.artifactId !== null) protocols.push(made.artifactId);
      }
      return { state: next, readouts: { type, treatment: TREATMENT_FOR[type], protocols } };
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Resistance

/** The `build-resistance` task kind: Medical raises resistance to one infection type a level. */
export function buildResistanceKind(): TaskKind {
  return taskKind({
    id: BUILD_RESISTANCE,
    name: 'Build Resistance',
    lead: 'medical',
    params: TypeParamsSchema,
    baseDuration: (params, state, commanderId) => {
      const level = medicineOf(state, commanderId).resistance[params.type];
      const t = tuning.survival.medicine.value.resistanceTime;
      return (t * (level + 1)) as typeof t;
    },
    inputs: (state, commanderId, params) => {
      const level = medicineOf(state, commanderId).resistance[params.type];
      return materialInputs({
        'medical-extracts': tuning.survival.medicine.value.resistanceExtracts * (level + 1),
      });
    },
    check: (state, commanderId, params) =>
      medicineOf(state, commanderId).resistance[params.type] >= 5
        ? `Resistance to ${params.type} infection is as high as it goes.`
        : undefined,
    complete: (state, commanderId, task) => {
      const m = medicineOf(state, commanderId);
      const type = task.params.type;
      const level = Math.min(5, m.resistance[type] + 1);
      return {
        state: withMedicine(state, commanderId, {
          ...m,
          resistance: { ...m.resistance, [type]: level },
        }),
        readouts: {
          type,
          level,
          reduction: tuning.survival.medicine.value.resistance[level - 1] ?? 0,
        },
      };
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Supplies

export const MakeSuppliesParamsSchema = z.strictObject({
  supply: z.enum(SUPPLIES),
  batches: z.number().int().min(1).max(10).default(1),
  /** Solace Lichen for the better version of a treatment (0074). */
  lichen: z.boolean().default(false),
});
export type MakeSuppliesParams = z.output<typeof MakeSuppliesParamsSchema>;

/** One batch's inputs (kg by material) and output (Medpacs or doses). */
export function supplyRecipe(supply: Supply, lichen: boolean) {
  const r = tuning.survival.medicine.value.recipes;
  if (supply === 'medpac') return r.medpac;
  return lichen ? r.lichen : r.treatment;
}

const scaledInputs = (inputs: Readonly<Record<string, number>>, batches: number) =>
  Object.fromEntries(Object.entries(inputs).map(([id, kg]) => [id, kg * batches]));

/** The `make-medical-supplies` task kind: Medical makes Medpacs or researched treatments. */
export function makeMedicalSuppliesKind(): TaskKind {
  return taskKind({
    id: MAKE_MEDICAL_SUPPLIES,
    name: 'Make Medical Supplies',
    lead: 'medical',
    params: MakeSuppliesParamsSchema,
    baseDuration: (params) => {
      const t = tuning.survival.medicine.value.recipes.time;
      return (t * params.batches) as typeof t;
    },
    inputs: (_state, _commanderId, params) =>
      materialInputs(
        scaledInputs(supplyRecipe(params.supply, params.lichen).inputs, params.batches),
      ),
    check: (state, commanderId, params) => {
      if (params.supply === 'medpac') {
        return params.lichen ? 'Medpacs are made from common materials only.' : undefined;
      }
      const type = INFECTION_TYPES.find((t) => TREATMENT_FOR[t] === params.supply);
      if (type !== undefined && !researched(state, commanderId, type)) {
        return `${TREATMENT_NAMES[params.supply]} aren't researched yet.`;
      }
      return undefined;
    },
    complete: (state, commanderId, task) => {
      const { supply, batches, lichen } = task.params;
      const made = supplyRecipe(supply, lichen).output * batches;
      if (supply === 'medpac') {
        const stores = storesOf(state, commanderId);
        return {
          state: withStores(state, commanderId, { ...stores, medpacs: stores.medpacs + made }),
          readouts: { supply, made },
        };
      }
      return { state: changeSupply(state, commanderId, supply, made), readouts: { supply, made } };
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Standing medical orders (0041 79i, 0062 92f)

/**
 * Crafts Medpacs from the hold's common materials, enough for `needed`, if they're aboard. Returns
 * the state and how many were made.
 */
export function craftMedpacs(
  state: GalaxyState,
  commanderId: CommanderId,
  needed: number,
): { readonly state: GalaxyState; readonly made: number } {
  const recipe = tuning.survival.medicine.value.recipes.medpac;
  const batches = Math.ceil(needed / recipe.output);
  const enough = Object.entries(recipe.inputs).every(
    ([id, kg]) => cargoAmount(state, commanderId, id) >= kg * batches - 1e-9,
  );
  if (batches <= 0 || !enough) return { state, made: 0 };
  let next = state;
  for (const [id, kg] of Object.entries(recipe.inputs)) {
    next = takeCargo(next, commanderId, id, kg * batches);
  }
  const made = batches * recipe.output;
  const stores = storesOf(next, commanderId);
  return {
    state: withStores(next, commanderId, { ...stores, medpacs: stores.medpacs + made }),
    made,
  };
}

/** What standing orders did for one outbreak at one half-step. */
export type OrderOutcome =
  | { readonly kind: 'none'; readonly state: GalaxyState }
  | {
      readonly kind: 'cured';
      readonly state: GalaxyState;
      readonly treatment: Treatment;
      readonly doses: number;
    }
  | {
      readonly kind: 'eased';
      readonly state: GalaxyState;
      readonly doses: number;
      readonly crafted: number;
    };

/** Standing orders: treat from stock, the matching treatment first, Medpacs (crafted if out) next. */
export function standingOrders(
  state: GalaxyState,
  commanderId: CommanderId,
  type: InfectionType,
  doses: number,
  /** Doses of the matching treatment: fewer when targeted (a Treatment Protocol, AR-0170). */
  treatmentDoses: number = doses,
): OrderOutcome {
  const m = medicineOf(state, commanderId);
  const treatment = TREATMENT_FOR[type];
  if (m.researched.includes(type) && m.supplies[treatment] >= treatmentDoses) {
    return {
      kind: 'cured',
      state: changeSupply(state, commanderId, treatment, -treatmentDoses),
      treatment,
      doses: treatmentDoses,
    };
  }
  let next = state;
  let crafted = 0;
  const have = storesOf(next, commanderId).medpacs;
  if (have < doses) {
    const made = craftMedpacs(next, commanderId, doses - have);
    next = made.state;
    crafted = made.made;
  }
  const stores = storesOf(next, commanderId);
  if (stores.medpacs < doses) return { kind: 'none', state };
  return {
    kind: 'eased',
    state: withStores(next, commanderId, { ...stores, medpacs: stores.medpacs - doses }),
    doses,
    crafted,
  };
}
