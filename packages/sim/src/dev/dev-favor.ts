// Dev favor changes (AR-0118): `change-dev-favor` changes a Commander's favor with one holder
// through the favor change API, with its ripples (AR-0120), so the caps, ripples, the log and the
// tier events can be tried before the systems that change favor exist. `emerge-dev-faction` fires
// a faction's trigger (AR-0121) before the systems behind the triggers exist; `commit-dev-atrocity`
// records an Atrocity (AR-0124) before the deeds that cause them exist; `start-dev-underground`
// defects from A.R.I. as far as favor goes and sends the Loyalists underground (AR-0123) before
// defection exists (E26). Local and test only.

import { z } from 'zod';
import { defineAction } from '../actions/index.js';
import { reject } from '../commands/index.js';
import {
  AtrocityKindSchema,
  goUnderground,
  markAriDefected,
  changeFavorWithRipples,
  commitAtrocity,
  emergeFaction,
  FACTION_TRIGGERS,
  FavorHolderIdSchema,
  favorOf,
  FavorReasonSchema,
  FavorSourceSchema,
  SectorIdSchema,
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

/** Fires a faction trigger for a Commander: the faction appears, as the real trigger will make it. */
export const emergeDevFaction = defineAction(
  'emerge-dev-faction',
  { commanderId: CommanderIdSchema, trigger: z.enum(FACTION_TRIGGERS) },
  (state, { commanderId, trigger }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const done = emergeFaction(state, commanderId, trigger, now);
    if (done.holderId === null) {
      return reject('CONFLICT', `${commanderId} already has the faction that ${trigger} brings.`);
    }
    return { state: done.state, events: done.events };
  },
);

/** Records an Atrocity by a Commander, with its favor losses, as the real deeds will. */
export const commitDevAtrocity = defineAction(
  'commit-dev-atrocity',
  {
    commanderId: CommanderIdSchema,
    kind: AtrocityKindSchema,
    victim: FavorHolderIdSchema,
    sectorId: SectorIdSchema,
  },
  (state, { commanderId, kind, victim, sectorId }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const done = commitAtrocity(state, commanderId, { kind, victim, sectorId }, { now });
    return { state: done.state, events: done.events };
  },
);

/** Defection as far as favor goes: A.R.I. favor stops fading and rising; the Loyalists go underground. */
export const startDevUnderground = defineAction(
  'start-dev-underground',
  { commanderId: CommanderIdSchema },
  (state, { commanderId }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const done = goUnderground(state, commanderId, now);
    if (done.state === state) {
      return reject('CONFLICT', `${commanderId} has no open Loyalists to send underground.`);
    }
    return { state: markAriDefected(done.state, commanderId, now), events: done.events };
  },
);
