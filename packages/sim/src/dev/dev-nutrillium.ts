// Dev Nutrillium grants (AR-0147): `grant-dev-nutrillium` adds kilograms of one behavior to a
// Commander's stock, as if mined or refined, so boosts, containment and the incidents can be tried
// before refining (E15) exists. The grant goes through the same store as real gains: what doesn't
// fit in containment is held uncontained (it is not a byproduct, so no vent order applies).
// Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';
import { addNutrillium, NutrilliumIdSchema } from '../nutrillium/index.js';

export const DEV_NUTRILLIUM_GRANTED_EVENT = 'dev-nutrillium-granted';

/** Adds `amount` kg of one behavior to a Commander's stock. */
export const grantDevNutrillium = defineAction(
  'grant-dev-nutrillium',
  {
    commanderId: CommanderIdSchema,
    behavior: NutrilliumIdSchema,
    amount: z.number().positive().max(1000),
  },
  (state, { commanderId, behavior, amount }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const added = addNutrillium(state, commanderId, behavior, amount, now);
    return {
      state: added.state,
      events: [{ kind: DEV_NUTRILLIUM_GRANTED_EVENT, commanderId, data: { behavior, amount } }],
    };
  },
);
