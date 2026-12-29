// System actions (AR-0037, decision 0112): account lifecycle changes the API applies to a galaxy
// itself, never sent over HTTP. They go through the same write path as commands (load, advance,
// apply, save) and report a `system` event.

import { reject } from '../commands/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';
import { defineAction, defineActionRegistry } from './framework.js';

/**
 * Marks a Commander ownerless: its account was deleted or closed. The Commander stays in the
 * galaxy with everything it changed; E09 makes ownerless Commanders dormant and subject to
 * neglect decay. Marking one that's already ownerless changes nothing, so a retried deletion is
 * safe.
 */
export const markCommanderOwnerless = defineAction(
  'mark-commander-ownerless',
  { commanderId: CommanderIdSchema },
  (state, { commanderId }, { now }) => {
    const commander = state.commanders[commanderId];
    if (commander === undefined) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    if (commander.ownerlessSince !== undefined) return { state, events: [] };
    // The account is gone: drop the link to it (AR-0092).
    const owned = { ...commander };
    delete owned.accountId;
    return {
      state: {
        ...state,
        commanders: {
          ...state.commanders,
          [commanderId]: { ...owned, status: 'ownerless', ownerlessSince: now },
        },
      },
      events: [{ kind: 'commander-ownerless', data: { commanderId }, commanderId: null }],
    };
  },
);

/** The system actions channel. */
export const SYSTEM_ACTIONS = defineActionRegistry('system', [markCommanderOwnerless]);
