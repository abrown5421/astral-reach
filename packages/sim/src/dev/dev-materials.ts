// Dev material grants (AR-0154): `grant-dev-materials` loads kilograms of one material into a
// Commander's cargo hold, as if mined or made, so recipes, the drive upgrades and the refinery can
// be tried before mining (AR-0155) and fabrication (AR-0160) supply them. Like a real gain it loads
// only what fits. Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';
import { loadCargo, MaterialIdSchema } from '../materials/index.js';

export const DEV_MATERIALS_GRANTED_EVENT = 'dev-materials-granted';

/** Loads up to `amount` kg of one material into a Commander's cargo hold. */
export const grantDevMaterials = defineAction(
  'grant-dev-materials',
  {
    commanderId: CommanderIdSchema,
    material: MaterialIdSchema,
    amount: z.number().positive().max(100_000),
  },
  (state, { commanderId, material, amount }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const loaded = loadCargo(state, commanderId, material, amount);
    return {
      state: loaded.state,
      events: [
        {
          kind: DEV_MATERIALS_GRANTED_EVENT,
          commanderId,
          data: { material, amount, added: loaded.added },
        },
      ],
    };
  },
);
