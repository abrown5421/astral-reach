// Breakaways and Successor States (AR-0128; 0082 56d, 56e, 0030, 0036).
//
// - **Breakaway:** holdings that rebel leave the Commander and form a living NPC civilization,
//   Hostile toward them at first (a favor record). Holdings (E21) call `formBreakaway` when they
//   rebel; a Reintegration treaty (E24) or conquest calls `endBreakaway`, and the Breakaway then
//   follows the conquered-peoples rules (a conquered faction, AR-0121).
// - **Successor State:** when a Collapse Crisis ends the game (AR-0126), the rebel factions seize
//   the home world and what's left, and the civilization becomes a Successor State. The Commander's
//   game is over: their commands are refused. Treaties with it lapse (E24).
// - **History:** each fall, retirement and breakaway enters the galaxy's history, public and kept
//   for good. Names and history text are written lazily from seeded facts (text.ts).
//
// NPC behavior is E27. Successor and Heir States are public: every Commander's view lists them.

import { z } from 'zod';
import {
  reject,
  type CommandDefinition,
  type CommandRegistry,
  type EventInput,
  type HandlerResult,
} from '../commands/index.js';
import {
  addFavorHolder,
  emergeFaction,
  favorOf,
  hasFallen,
  type CommandersFall,
} from '../favor/index.js';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart } from '../views/index.js';
import {
  CommanderEndSchema,
  HistoryEntrySchema,
  NpcCivilizationSchema,
  type CommanderEnd,
  type HistoryKind,
  type NpcCivilization,
} from './schema.js';

/** Event: rebel holdings broke away and formed their own civilization. */
export const BREAKAWAY_FORMED_EVENT = 'breakaway-formed';
/** Event: a Breakaway came back, by Reintegration or conquest. */
export const BREAKAWAY_ENDED_EVENT = 'breakaway-ended';
/** Event: a fallen civilization became a Successor State. */
export const SUCCESSOR_STATE_FORMED_EVENT = 'successor-state-formed';

/** The Commander's end, if their game is over (fallen or retired). */
export function commanderEnd(state: GalaxyState, commanderId: string): CommanderEnd | undefined {
  return state.commanders[commanderId]?.ended;
}

/** Adds an NPC civilization and its history entry; returns both IDs. */
export function addCivilization(
  state: GalaxyState,
  civilization: Omit<NpcCivilization, 'id'>,
  history: HistoryKind | null,
): { readonly state: GalaxyState; readonly id: string; readonly historyId: string | null } {
  const made = nextId(state, 'civilization');
  const id = made.id;
  let next: GalaxyState = {
    ...made.state,
    civilizations: { ...made.state.civilizations, [id]: { id, ...civilization } },
  };
  let historyId: string | null = null;
  if (history !== null) {
    const entry = nextId(next, 'history');
    historyId = entry.id;
    next = {
      ...entry.state,
      history: [
        ...entry.state.history,
        {
          id: entry.id,
          at: civilization.formedAt,
          kind: history,
          commanderId: civilization.fromCommanderId,
          civilizationId: id,
        },
      ],
    };
  }
  return { state: next, id, historyId };
}

/**
 * Holdings that rebelled break away (0082 56d): a new NPC civilization, Hostile toward the
 * Commander at first, with the holdings it took. The hook holdings (E21) call.
 */
export function formBreakaway(
  state: GalaxyState,
  commanderId: string,
  holdingIds: readonly string[],
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[]; readonly id: string } {
  const added = addCivilization(
    state,
    { kind: 'breakaway', formedAt: now, fromCommanderId: commanderId, holdingIds: [...holdingIds] },
    'breakaway',
  );
  const next = Object.hasOwn(state.favor, commanderId)
    ? addFavorHolder(
        added.state,
        commanderId,
        added.id,
        'npc-faction',
        tuning.favor.breakawayStartingFavor.value,
        now,
      )
    : added.state;
  return {
    state: next,
    id: added.id,
    events: [
      {
        kind: BREAKAWAY_FORMED_EVENT,
        commanderId,
        data: { civilizationId: added.id, holdingIds: [...holdingIds] },
      },
    ],
  };
}

/**
 * A Breakaway comes back to the Commander it left (0082 56d), by a Reintegration treaty (E24) or
 * by conquest: it ends as a civilization and joins the Commander's people as a conquered people
 * (AR-0121), with the conquered-peoples rules from there.
 */
export function endBreakaway(
  state: GalaxyState,
  civilizationId: string,
  by: 'reintegration' | 'conquest',
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const civilization = state.civilizations[civilizationId];
  if (civilization?.kind !== 'breakaway' || civilization.endedAt !== undefined) {
    throw new Error(`${civilizationId} is not a Breakaway that can come back.`);
  }
  const commanderId = civilization.fromCommanderId;
  let next: GalaxyState = {
    ...state,
    civilizations: {
      ...state.civilizations,
      [civilizationId]: { ...civilization, endedAt: now, endedBy: by },
    },
  };
  // Its favor record ends with it; its people join the Commander's as a conquered people.
  const favor = favorOf(next, commanderId);
  if (Object.hasOwn(favor.holders, civilizationId)) {
    next = {
      ...next,
      favor: {
        ...next.favor,
        [commanderId]: {
          ...favor,
          holders: Object.fromEntries(
            Object.entries(favor.holders).filter(([id]) => id !== civilizationId),
          ),
        },
      },
    };
  }
  const joined = emergeFaction(next, commanderId, 'conquest', now);
  return {
    state: joined.state,
    events: [
      {
        kind: BREAKAWAY_ENDED_EVENT,
        commanderId,
        data: { civilizationId, by, holderId: joined.holderId },
      },
      ...joined.events,
    ],
  };
}

/** Marks the Commander's game over: fallen or retired, with what their civilization became. */
export function endCommander(
  state: GalaxyState,
  commanderId: string,
  end: CommanderEnd,
): GalaxyState {
  const commander = state.commanders[commanderId];
  if (commander === undefined) throw new Error(`No Commander ${commanderId} in this galaxy.`);
  return {
    ...state,
    commanders: { ...state.commanders, [commanderId]: { ...commander, ended: end } },
  };
}

/**
 * Game over (0082 56e): the rebels seize the home world and what's left, and the civilization
 * becomes a Successor State. The collapse timer calls it when a Crisis ends the game.
 */
export const formSuccessorState: CommandersFall = (state, commanderId, now) => {
  if (commanderEnd(state, commanderId) !== undefined) return { state, events: [] };
  const added = addCivilization(
    state,
    { kind: 'successor-state', formedAt: now, fromCommanderId: commanderId, holdingIds: [] },
    'fall',
  );
  return {
    state: endCommander(added.state, commanderId, {
      at: now,
      fate: 'fallen',
      civilizationId: added.id,
    }),
    events: [
      { kind: SUCCESSOR_STATE_FORMED_EVENT, commanderId, data: { civilizationId: added.id } },
    ],
  };
};

/** Why an ended Commander's commands are refused. */
function endedMessage(fate: CommanderEnd['fate']): string {
  return fate === 'fallen'
    ? 'Your rule is over: your people overthrew you. Begin a new expedition to play again.'
    : 'You retired from command. Begin a new expedition to play again.';
}

/** Refuses every command from a Commander whose game is over (fallen or retired). */
export function withEndedCommanderGuard<R extends CommandRegistry>(registry: R): R {
  const definitions: Record<string, CommandDefinition> = {};
  for (const [type, definition] of Object.entries(registry.definitions)) {
    definitions[type] = {
      ...definition,
      handle: (state, command, context): HandlerResult => {
        const end = commanderEnd(state, context.commanderId);
        if (end !== undefined) return reject('NOT_ALLOWED', endedMessage(end.fate));
        if (hasFallen(state, context.commanderId)) {
          return reject('NOT_ALLOWED', endedMessage('fallen'));
        }
        return definition.handle(state, command, context);
      },
    };
  }
  return Object.freeze({ ...registry, definitions: Object.freeze(definitions) }) as R;
}

/** The `civilizations` view part: NPC civilizations from Commanders, and the galaxy's history. */
export const CivilizationsPartSchema = z.strictObject({
  /**
   * Successor and Heir States (public), and Breakaways from the viewer's own civilization (others'
   * are met through contact, E24). Oldest first.
   */
  civilizations: z.array(NpcCivilizationSchema),
  /** The galaxy's history, oldest first: public. */
  history: z.array(HistoryEntrySchema),
  /** How the viewer's own game ended, or null while it goes on. */
  ended: CommanderEndSchema.nullable(),
  /** When the viewer's people overthrew them, or null. */
  fallenAt: RealTimestampSchema.nullable(),
});
export type CivilizationsPart = z.infer<typeof CivilizationsPartSchema>;

export const CIVILIZATIONS_PART = viewPart(CivilizationsPartSchema, (state, viewerId) => ({
  civilizations: Object.values(state.civilizations)
    .filter((c) => c.kind !== 'breakaway' || c.fromCommanderId === viewerId)
    .sort((a, b) => a.formedAt - b.formedAt || a.id.localeCompare(b.id, 'en', { numeric: true })),
  history: [...state.history],
  ended: commanderEnd(state, viewerId) ?? null,
  fallenAt: favorOf(state, viewerId).collapse?.fallenAt ?? null,
}));
