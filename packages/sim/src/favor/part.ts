// Starting favor (AR-0118; 0099 F5): A.R.I. at 75, and the internal factions a Commander starts
// with, the Crew and the A.R.I. Loyalists, at 60.

import type { StartingPart } from '../commanders/starting-state.js';
import type { CommanderId } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { ARI_HOLDER, STARTING_FACTIONS, startingFactionFavor } from './holders.js';
import type { CommanderFavor } from './schema.js';

/** A new Commander's favor, set at `at`. */
export function startingFavor(at: number): CommanderFavor {
  return {
    holders: {
      ...Object.fromEntries(
        STARTING_FACTIONS.map((id) => [
          id,
          { kind: 'internal-faction' as const, value: startingFactionFavor(id), setAt: at },
        ]),
      ),
      [ARI_HOLDER]: { kind: 'ari', value: tuning.favor.startingFavor.value.ari, setAt: at },
    },
    log: [],
  };
}

export const FAVOR_PART_ID = 'favor';

/** Gives a new Commander their starting favor. */
export const FAVOR_PART: StartingPart = {
  id: FAVOR_PART_ID,
  apply: (state, { commanderId, now }) => ({
    ...state,
    favor: { ...state.favor, [commanderId as CommanderId]: startingFavor(now) },
  }),
};
