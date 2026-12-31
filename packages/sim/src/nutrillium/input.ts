// Nutrillium as a task input (AR-0146): tasks take NT by behavior ID (`nt-8`, `nt-9`, …) through
// the task framework (AR-0102), which gives it back in full if the task is cancelled.

import type { TaskInputKind } from '../departments/index.js';
import { behaviorLabel, NutrilliumIdSchema } from './behaviors.js';
import { addNutrillium, takeNutrillium } from './store.js';
import { availableNutrillium } from './stock.js';

export const NUTRILLIUM_INPUT_KIND = 'nutrillium';

function behavior(id: string) {
  const parsed = NutrilliumIdSchema.safeParse(id);
  if (!parsed.success) throw new Error(`No Nutrillium behavior "${id}".`);
  return parsed.data;
}

const input: TaskInputKind = {
  available: (state, commanderId, id) =>
    NutrilliumIdSchema.safeParse(id).success
      ? availableNutrillium(state, commanderId, behavior(id))
      : 0,
  take: (state, commanderId, id, amount, now) =>
    takeNutrillium(state, commanderId, behavior(id), amount, now),
  give: (state, commanderId, id, amount, now) =>
    addNutrillium(state, commanderId, behavior(id), amount, now).state,
  label: (id) => (NutrilliumIdSchema.safeParse(id).success ? behaviorLabel(behavior(id)) : id),
};

export const NUTRILLIUM_INPUT: TaskInputKind = Object.freeze(input);
