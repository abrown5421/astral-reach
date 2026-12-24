// Dev commands (AR-0020): a tiny, clearly fake system that exercises the whole command path before
// real game commands exist. The API registers it only when APP_ENV is local or test; staging and
// production never see these commands. It is not game design and has no canon behind it.
//
// - `dev-note`: adds a note to the acting Commander. A duplicate note is a rule rejection, so the
//   path has a real 422 to return.
// - `dev-schedule`: schedules a timer that adds a note when it fires, so tests can show timers
//   resolving before a command applies.
// - The `devNotes` view part shows a Commander their notes and pending dev timers.
//
// Notes live as changes on the Commander's own entity (`commander:<id>`), so they are private.

import { z } from 'zod';
import { changeKind, defineChangeKinds, recordChange, viewEntity } from '../changes/index.js';
import { defineAction, defineActionRegistry } from '../actions/index.js';
import { defineCommand, reject } from '../commands/index.js';
import { CommanderIdSchema, type GalaxyState } from '../galaxy/index.js';
import { gameHours } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import { timerEndsAt } from '../timers/schema.js';
import { viewPart } from '../views/index.js';

/** The entity that holds a Commander's dev notes. */
export const devNotesEntity = (commanderId: string): string => `commander:${commanderId}`;

interface DevNotesEntity {
  readonly notes: readonly string[];
}

export const DEV_CHANGE_KINDS = defineChangeKinds({
  'dev-note': changeKind(z.object({ text: z.string() }), (entity, { text }) => ({
    notes: [...(entity as DevNotesEntity).notes, text],
  })),
});

/** A Commander's dev notes, oldest first. */
export function devNotesOf(state: GalaxyState, commanderId: string): readonly string[] {
  const viewed = viewEntity<DevNotesEntity>(
    state,
    devNotesEntity(commanderId),
    { notes: [] },
    DEV_CHANGE_KINDS,
  );
  if (!viewed.ok) throw new Error(viewed.error.message);
  return viewed.value.notes;
}

function addNote(state: GalaxyState, commanderId: string, text: string, now: number): GalaxyState {
  const recorded = recordChange(
    state,
    { entity: devNotesEntity(commanderId), kind: 'dev-note', data: { text } },
    now,
    DEV_CHANGE_KINDS,
  );
  if (!recorded.ok) throw new Error(recorded.error.message);
  return recorded.value.state;
}

export const DEV_TIMER_KINDS = defineTimerKinds({
  'dev-timer': timerKind(z.object({ label: z.string() }), (state, timer, { now }) => {
    if (timer.owner === null) return { state, events: [] };
    return {
      state: addNote(state, timer.owner, `timer: ${timer.payload.label}`, now),
      events: [{ kind: 'dev-timer-fired', data: { label: timer.payload.label } }],
    };
  }),
});

/** The longest dev timer: one game year (one real day). */
const MAX_DEV_TIMER_GAME_HOURS = 24 * 366;

export const devNote = defineCommand(
  'dev-note',
  { text: z.string().trim().min(1).max(200) },
  (state, { text }, { commanderId, now }) => {
    if (devNotesOf(state, commanderId).includes(text)) {
      return reject('CONFLICT', 'You already have that note.');
    }
    return {
      state: addNote(state, commanderId, text, now),
      events: [{ kind: 'dev-note-added', data: { text } }],
    };
  },
);

export const devSchedule = defineCommand(
  'dev-schedule',
  {
    label: z.string().trim().min(1).max(40),
    afterGameHours: z.number().int().min(1).max(MAX_DEV_TIMER_GAME_HOURS),
  },
  (state, { label, afterGameHours }, { commanderId, now }) => {
    const scheduled = scheduleTimer(
      state,
      {
        kind: 'dev-timer',
        duration: gameHours(afterGameHours),
        payload: { label },
        owner: commanderId,
      },
      now,
      DEV_TIMER_KINDS,
    );
    if (!scheduled.ok) return reject('INVALID_CONTEXT', scheduled.error.message);
    return {
      state: scheduled.state,
      events: [
        {
          kind: 'dev-timer-scheduled',
          data: { label, endsAt: timerEndsAt(scheduled.timer) },
        },
      ],
    };
  },
);

/** The dev commands, for registries in local and test builds. */
export const DEV_COMMAND_DEFINITIONS = [devNote, devSchedule] as const;

// Dev actions (AR-0041): debug changes sent through `POST /api/dev/galaxies/:id/actions`, never
// through the command path. Later epics add real ones (grant materials, reveal the map, …).

/** Adds a note to any Commander in the galaxy: no duplicate check, no acting Commander needed. */
export const addDevNote = defineAction(
  'add-dev-note',
  { commanderId: CommanderIdSchema, text: z.string().trim().min(1).max(200) },
  (state, { commanderId, text }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    return {
      state: addNote(state, commanderId, text, now),
      events: [{ kind: 'dev-note-added', data: { text }, commanderId }],
    };
  },
);

/** The dev actions channel, for local and test builds only. */
export const DEV_ACTIONS = defineActionRegistry('dev', [addDevNote]);

export const DevNotesPartSchema = z.strictObject({
  notes: z.array(z.string()),
  pendingTimers: z.array(z.strictObject({ label: z.string(), endsAt: z.number().int() })),
});

export const DEV_VIEW_PARTS = {
  devNotes: viewPart(DevNotesPartSchema, (state, commanderId) => ({
    notes: [...devNotesOf(state, commanderId)],
    pendingTimers: state.timers
      .filter((timer) => timer.kind === 'dev-timer' && timer.owner === commanderId)
      .map((timer) => ({
        label: (timer.payload as { label: string }).label,
        endsAt: timerEndsAt(timer),
      })),
  })),
} as const;
