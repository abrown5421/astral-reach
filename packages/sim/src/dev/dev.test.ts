import { placedCommander } from '../galaxy/index.js';
import { describe, expect, it } from 'vitest';
import { applyCommand, defineCommandRegistry } from '../commands/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { MS_PER_HOUR, toRealMs, gameHours } from '../time/index.js';
import { advanceTo } from '../timers/index.js';
import { defineViewParts, eventsFor, viewFor, BASE_VIEW_PARTS } from '../views/index.js';
import { DEV_COMMAND_DEFINITIONS, DEV_TIMER_KINDS, DEV_VIEW_PARTS, devNotesOf } from './dev.js';

const T0 = 1_767_225_600_000;
const registry = defineCommandRegistry(DEV_COMMAND_DEFINITIONS);
const views = defineViewParts({ ...BASE_VIEW_PARTS, ...DEV_VIEW_PARTS });

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('dev-test'), 1, T0);
  return {
    ...state,
    commanders: { a: placedCommander('a', T0), b: placedCommander('b', T0) },
  };
}

function apply(state: GalaxyState, command: unknown, commanderId = 'a', now = T0) {
  const result = applyCommand(registry, state, command, { now, commanderId });
  if (!result.ok) throw new Error(JSON.stringify(result.rejection));
  return result;
}

describe('dev commands', () => {
  it('dev-note adds a private note and an event', () => {
    const result = apply(galaxy(), { type: 'dev-note', text: ' hello ' });
    expect(devNotesOf(result.state, 'a')).toEqual(['hello']);
    expect(devNotesOf(result.state, 'b')).toEqual([]);
    expect(result.events.map((e) => [e.kind, e.commanderId, e.data])).toEqual([
      ['dev-note-added', 'a', { text: 'hello' }],
    ]);
  });

  it('rejects a duplicate note as a rule conflict, and invalid input as validation', () => {
    const once = apply(galaxy(), { type: 'dev-note', text: 'same' });
    const twice = applyCommand(
      registry,
      once.state,
      { type: 'dev-note', text: 'same' },
      {
        now: T0,
        commanderId: 'a',
      },
    );
    expect(!twice.ok && twice.rejection.code).toBe('CONFLICT');
    const empty = applyCommand(
      registry,
      galaxy(),
      { type: 'dev-note', text: '  ' },
      {
        now: T0,
        commanderId: 'a',
      },
    );
    expect(!empty.ok && empty.rejection.code).toBe('VALIDATION');
  });

  it('dev-schedule sets a timer that adds a note when it fires', () => {
    const scheduled = apply(galaxy(), { type: 'dev-schedule', label: 'ping', afterGameHours: 6 });
    const endsAt = T0 + toRealMs(gameHours(6));
    expect(scheduled.events[0]?.data).toEqual({ label: 'ping', endsAt });

    const before = viewFor(scheduled.state, 'a', T0, views);
    expect(before.ok && before.view.parts.devNotes).toEqual({
      notes: [],
      pendingTimers: [{ label: 'ping', endsAt }],
    });

    const advanced = advanceTo(scheduled.state, endsAt + MS_PER_HOUR, DEV_TIMER_KINDS);
    if (!advanced.ok) throw new Error(advanced.error.message);
    expect(devNotesOf(advanced.state, 'a')).toEqual(['timer: ping']);
    expect(advanced.events.map((e) => [e.kind, e.commanderId])).toEqual([['dev-timer-fired', 'a']]);
    expect(eventsFor(advanced.events, 'b', advanced.state)).toEqual([]);

    const after = viewFor(advanced.state, 'a', endsAt + MS_PER_HOUR, views);
    expect(after.ok && after.view.parts.devNotes).toEqual({
      notes: ['timer: ping'],
      pendingTimers: [],
    });
  });
});
