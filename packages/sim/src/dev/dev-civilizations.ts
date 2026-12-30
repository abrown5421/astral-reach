// Dev civilizations (AR-0128): `form-dev-breakaway` breaks holdings away as rebellion will once
// holdings exist (E21), and `fall-dev-civilization` ends a Commander's game as a Collapse Crisis does,
// so Breakaways, Successor States, the history and the Chronicle can be tried without days of
// favor loss. Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { commanderEnd, formBreakaway, formSuccessorState } from '../civilizations/index.js';
import { reject } from '../commands/index.js';
import { CIVILIZATION_FALLEN_EVENT } from '../favor/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';

export const formDevBreakaway = defineAction(
  'form-dev-breakaway',
  {
    commanderId: CommanderIdSchema,
    holdingIds: z.array(z.string().min(1).max(60)).max(20).default([]),
  },
  (state, { commanderId, holdingIds }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const formed = formBreakaway(state, commanderId, holdingIds, now);
    return { state: formed.state, events: formed.events };
  },
);

export const fallDevCivilization = defineAction(
  'fall-dev-civilization',
  { commanderId: CommanderIdSchema },
  (state, { commanderId }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    if (commanderEnd(state, commanderId) !== undefined) {
      return reject('CONFLICT', `${commanderId}'s game is already over.`);
    }
    const fallen = formSuccessorState(state, commanderId, now);
    return {
      state: fallen.state,
      events: [{ kind: CIVILIZATION_FALLEN_EVENT, commanderId, data: {} }, ...fallen.events],
    };
  },
);
