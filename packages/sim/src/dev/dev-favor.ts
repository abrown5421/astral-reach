// Dev favor changes (AR-0118): `change-dev-favor` changes a Commander's favor with one holder
// through the favor change API, with its ripples (AR-0120), so the caps, ripples, the log and the
// tier events can be tried before the systems that change favor exist. Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import {
  changeFavorWithRipples,
  FavorHolderIdSchema,
  favorOf,
  FavorReasonSchema,
  FavorSourceSchema,
} from '../favor/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';

/** Changes a Commander's favor with one holder by `delta`. */
export const changeDevFavor = defineAction(
  'change-dev-favor',
  {
    commanderId: CommanderIdSchema,
    holderId: FavorHolderIdSchema,
    delta: z.number().min(-100).max(100),
    source: FavorSourceSchema.default('deliberate'),
    reason: FavorReasonSchema.default('dev-change'),
  },
  (state, { commanderId, holderId, delta, source, reason }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    if (!Object.hasOwn(favorOf(state, commanderId).holders, holderId)) {
      return reject('NOT_FOUND', `${commanderId} has no favor with "${holderId}".`);
    }
    const changed = changeFavorWithRipples(state, commanderId, [{ holderId, delta }], {
      source,
      reason,
      now,
    });
    return { state: changed.state, events: changed.events };
  },
);
