// Dev travel tools (AR-0149): `repair-dev-jump-drive` repairs one damaged jump drive part, or all
// of them, until the repairs themselves arrive (AR-0174, E17), so jumps and upgrades can be tried.
// Local and test only.

import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import { CommanderIdSchema } from '../galaxy/index.js';
import { jumpDriveOf, JumpDrivePartSchema, repairJumpDrivePart } from '../travel/index.js';

export const DEV_JUMP_DRIVE_REPAIRED_EVENT = 'dev-jump-drive-repaired';

/** Repairs one damaged part, or every one when no part is named. */
export const repairDevJumpDrive = defineAction(
  'repair-dev-jump-drive',
  { commanderId: CommanderIdSchema, part: JumpDrivePartSchema.optional() },
  (state, { commanderId, part }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const { damaged } = jumpDriveOf(state, commanderId);
    if (part !== undefined && !damaged.includes(part)) {
      return reject('CONFLICT', `The ${part} isn't damaged.`);
    }
    const parts = part === undefined ? damaged : [part];
    const next = parts.reduce((s, p) => repairJumpDrivePart(s, commanderId, p), state);
    return {
      state: next,
      events: [{ kind: DEV_JUMP_DRIVE_REPAIRED_EVENT, commanderId, data: { parts } }],
    };
  },
);
