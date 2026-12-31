// Recipes and fabrication (AR-0160; 0060 40j, 0038, 0069, materials.md): raw materials become
// refined materials, and refined materials components, through recipes. A recipe is data (inputs,
// output, time, facility, in the tuning module, Q99); the department follows from what it makes:
// Mining and Refining refines materials (`refine-material`), Engineering builds components
// (`build-component`). Where a material has more than one product or route (Silica Sand → Silicon
// or Glass), the Commander picks the recipe. No byproducts and no experimentation (40j).
//
// For now everything runs on the vessel; recipes that need a Fabricator at a holding (0069) wait
// for holdings (E21). The jump drive repairs' materials (0056, 0088: Structural Frame, Wiring,
// Circuit Boards, Coolant Systems, Shielding) can all be made on the vessel from what every
// arrival system guarantees (0061).

import { z } from 'zod';
import { taskKind, type DepartmentId, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { toRealMs, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart } from '../views/index.js';
import { material, materialName } from './catalog.js';
import type { JumpDrivePart } from '../travel/drive-schema.js';
import { materialInputs } from './input.js';
import { cargoAmount, loadCargo } from './stockpile.js';

export const FABRICATION_FACILITIES = ['vessel', 'fabricator'] as const;
export type Facility = (typeof FABRICATION_FACILITIES)[number];

export interface Recipe {
  readonly id: string;
  readonly name: string;
  /** kg of each input material for one batch. */
  readonly inputs: Readonly<Record<string, number>>;
  readonly output: { readonly id: string; readonly kg: number };
  /** Game time a batch takes, before department factors. */
  readonly time: GameDuration;
  readonly facility: Facility;
}

/** Every recipe, in the tuning module's order. */
export function recipes(): readonly Recipe[] {
  return tuning.fabrication.recipes.value;
}

export function recipeById(id: string): Recipe | undefined {
  return recipes().find((r) => r.id === id);
}

/** The department that makes a recipe's output: refined by Mining and Refining, components by Engineering. */
export function recipeDepartment(recipe: Recipe): DepartmentId {
  return material(recipe.output.id).tier === 'component' ? 'engineering' : 'mining-and-refining';
}

/** The facility's name, for players. */
const FACILITY_NAMES: Readonly<Record<Facility, string>> = {
  vessel: 'the vessel',
  fabricator: 'a Fabricator',
};

export const REFINE_MATERIAL = 'refine-material';
export const BUILD_COMPONENT = 'build-component';

/** Most batches one task runs. */
export const MOST_BATCHES = 10;

export const FabricationParamsSchema = z.strictObject({
  recipe: z.string().min(1),
  batches: z.number().int().min(1).max(MOST_BATCHES).default(1),
});
export type FabricationParams = z.output<typeof FabricationParamsSchema>;

/** Why a recipe can't run as this kind of task now, or undefined if it can. */
export function fabricationProblem(
  recipe: Recipe | undefined,
  lead: DepartmentId,
): string | undefined {
  if (recipe === undefined) return 'No such recipe.';
  if (recipeDepartment(recipe) !== lead) {
    return lead === 'engineering'
      ? `${recipe.name} refines a material: Mining and Refining runs it.`
      : `${recipe.name} builds a component: Engineering runs it.`;
  }
  // Holdings and their Fabricators come with E21.
  if (recipe.facility !== 'vessel') {
    return `${recipe.name} needs ${FACILITY_NAMES[recipe.facility]} at a holding.`;
  }
  return undefined;
}

const scaled = (recipe: Recipe, batches: number) =>
  Object.fromEntries(Object.entries(recipe.inputs).map(([id, kg]) => [id, kg * batches]));

const round3 = (n: number) => Math.round(n * 1000) / 1000;

function fabricationKind(id: string, name: string, lead: DepartmentId): TaskKind {
  return taskKind({
    id,
    name,
    lead,
    params: FabricationParamsSchema,
    baseDuration: (params) => {
      const recipe = recipeById(params.recipe);
      return ((recipe?.time ?? 0) * params.batches) as GameDuration;
    },
    inputs: (_state, _commanderId, params) => {
      const recipe = recipeById(params.recipe);
      return recipe === undefined ? [] : materialInputs(scaled(recipe, params.batches));
    },
    check: (_state, _commanderId, params) => fabricationProblem(recipeById(params.recipe), lead),
    complete: (state, commanderId, task) => {
      const recipe = recipeById(task.params.recipe);
      if (recipe === undefined) return { state, readouts: { kg: 0, reason: 'No such recipe.' } };
      const kg = recipe.output.kg * task.params.batches;
      // Outputs weigh no more than inputs, so they fit the space the inputs freed.
      const loaded = loadCargo(state, commanderId, recipe.output.id, kg);
      return {
        state: loaded.state,
        readouts: {
          recipe: recipe.name,
          material: recipe.output.id,
          name: materialName(recipe.output.id),
          kg: round3(loaded.added),
          lost: round3(kg - loaded.added),
        },
      };
    },
  });
}

/** `refine-material`: Mining and Refining turns raw materials into refined ones (40j). */
export const refineMaterialKind = (): TaskKind =>
  fabricationKind(REFINE_MATERIAL, 'Refine Material', 'mining-and-refining');

/** `build-component`: Engineering builds components from refined materials. */
export const buildComponentKind = (): TaskKind =>
  fabricationKind(BUILD_COMPONENT, 'Build Component', 'engineering');

/** How many batches of a recipe the hold's stock covers now. */
export function batchesOnHand(state: GalaxyState, commanderId: string, recipe: Recipe): number {
  return Math.min(
    MOST_BATCHES,
    ...Object.entries(recipe.inputs).map(([id, kg]) =>
      Math.floor(cargoAmount(state, commanderId, id) / kg + 1e-9),
    ),
  );
}

const RecipeViewSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  /** The task kind that runs it. */
  kind: z.enum([REFINE_MATERIAL, BUILD_COMPONENT]),
  inputs: z.array(z.strictObject({ id: z.string(), name: z.string(), kg: z.number().positive() })),
  output: z.strictObject({ id: z.string(), name: z.string(), kg: z.number().positive() }),
  /** Real ms a batch takes before department factors. */
  time: z.number().nonnegative(),
  facility: z.enum(FABRICATION_FACILITIES),
  /** Whether it can run on the vessel now. */
  available: z.boolean(),
  /** Batches the hold's stock covers now (at most `MOST_BATCHES`). */
  batchesOnHand: z.number().int().min(0),
});

export const FabricationPartSchema = z.strictObject({
  mostBatches: z.number().int().positive(),
  recipes: z.array(RecipeViewSchema),
});
export type FabricationPart = z.infer<typeof FabricationPartSchema>;

export function fabricationPart(state: GalaxyState, commanderId: string): FabricationPart {
  return {
    mostBatches: MOST_BATCHES,
    recipes: recipes().map((r) => ({
      id: r.id,
      name: r.name,
      kind: recipeDepartment(r) === 'engineering' ? BUILD_COMPONENT : REFINE_MATERIAL,
      inputs: Object.entries(r.inputs).map(([id, kg]) => ({ id, name: materialName(id), kg })),
      output: { id: r.output.id, name: materialName(r.output.id), kg: r.output.kg },
      time: toRealMs(r.time),
      facility: r.facility,
      available: r.facility === 'vessel',
      batchesOnHand: batchesOnHand(state, commanderId, r),
    })),
  };
}

export const fabricationViewPart = viewPart(FabricationPartSchema, (state, commanderId) =>
  fabricationPart(state, commanderId),
);

/**
 * The components each materials-based jump drive repair is built from, and the recipes that make
 * them (0056 38a, 0088 87a). AR-0175 and AR-0176 set how much of each a repair takes. The
 * containment chamber takes refined NT-9; navigation calibration and the drive control core
 * take work, not materials.
 */
export const REPAIR_PART_RECIPES: Readonly<
  Partial<Record<JumpDrivePart, Readonly<Record<string, readonly string[]>>>>
> = {
  'structural-frame': { 'structural-frame': ['structural-frame'] },
  'power-coupling': { wiring: ['wiring'], 'circuit-boards': ['circuit-boards'] },
  'coolant-loop': { 'coolant-systems': ['coolant-systems'] },
  // The material is the Commander's choice: lead is best, water ice heavy, bricks slowest.
  'radiation-shielding': {
    shielding: ['shielding', 'shielding-from-ice', 'shielding-from-bricks'],
  },
};
