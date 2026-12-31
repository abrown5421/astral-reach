// Materials as a task input (AR-0154): tasks take materials by ID from the vessel's cargo hold
// through the task framework (AR-0102), which gives them back in full if the task is cancelled.

import type { TaskInputKind } from '../departments/index.js';
import { isMaterialId, materialName } from './catalog.js';
import { cargoAmount, returnCargo, takeCargo } from './stockpile.js';

export const MATERIAL_INPUT_KIND = 'material';

function known(id: string): string {
  if (!isMaterialId(id)) throw new Error(`No material "${id}".`);
  return id;
}

const input: TaskInputKind = {
  available: (state, commanderId, id) =>
    isMaterialId(id) ? cargoAmount(state, commanderId, id) : 0,
  take: (state, commanderId, id, amount) => takeCargo(state, commanderId, known(id), amount),
  give: (state, commanderId, id, amount) => returnCargo(state, commanderId, known(id), amount),
  label: materialName,
};

export const MATERIAL_INPUT: TaskInputKind = Object.freeze(input);

/** Task inputs for kilograms of materials by ID. */
export function materialInputs(kg: Readonly<Record<string, number>>) {
  return Object.entries(kg).map(([id, amount]) => ({ kind: MATERIAL_INPUT_KIND, id, amount }));
}
