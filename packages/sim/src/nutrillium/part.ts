// The Nutrillium starting part (AR-0146): the vessel arrives with dwindled NT-8 and NT-9
// (travel.md), rolled from the Commander's seed. NT-7 arrives with cryostasis (AR-0163, AR-0165).

import type { StartingPart } from '../commanders/starting-state.js';
import { NUTRILLIUM_PART_ID, startingNutrillium, withNutrillium } from './stock.js';

export const NUTRILLIUM_PART: StartingPart = {
  id: NUTRILLIUM_PART_ID,
  apply: (state, { commanderId, now, rng }) =>
    withNutrillium(state, commanderId, startingNutrillium(rng, now)),
};
