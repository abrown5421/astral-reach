// The manifest starting part (AR-0163): the vessel's kit, rolled from the Commander's seed after
// the Nutrillium stock (whose NT-8 and NT-9 it balances against), then stowed aboard.

import type { StartingPart } from '../commanders/starting-state.js';
import { nutrilliumOf } from '../nutrillium/index.js';
import { startCryo } from './cryo.js';
import { rescheduleFood } from './food.js';
import { MANIFEST_PART_ID, rollManifest, stowManifest } from './manifest.js';

export const MANIFEST_PART: StartingPart = {
  id: MANIFEST_PART_ID,
  apply: (state, { commanderId, now, rng }) => {
    const { stock } = nutrilliumOf(state, commanderId);
    const kit = rollManifest({ nt8: stock['nt-8'] ?? 0, nt9: stock['nt-9'] ?? 0 }, rng);
    // The crew starts eating: the food clock runs from arrival (AR-0164).
    const stowed = rescheduleFood(stowManifest(state, commanderId, kit, now), commanderId, now);
    // The cryo bay takes its first month of NT-7 (AR-0165).
    return startCryo(stowed, commanderId, now);
  },
};
