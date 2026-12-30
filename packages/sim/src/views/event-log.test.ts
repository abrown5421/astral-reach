// Each Commander's event log and the "while you were away" report (AR-0098).

import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../commands/index.js';
import {
  createGalaxyState,
  GALAXY_DOCUMENT,
  placedCommander,
  type GalaxyState,
} from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { runScenario } from '../scenarios/index.js';
import { rootSeed } from '../seed/index.js';
import { migrate } from '../storage/index.js';
import { gameDateAt, MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { withoutKey } from '../testing/without-key.js';
import { defineEventVisibility, logEvents, viewFor, VIEWS } from './index.js';

const T0 = 1_767_225_600_000;
const A = 'commander-a';
const B = 'commander-b';
const C = 'commander-c';

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('event-log'), 1, T0);
  return {
    ...state,
    commanders: {
      [A]: placedCommander(A, T0),
      [B]: placedCommander(B, T0),
      [C]: { ...placedCommander(C, T0), status: 'ownerless', ownerlessSince: T0 },
    },
  };
}

function event(kind: string, at: number, commanderId: string | null): GameEvent {
  return { kind, data: { n: at - T0 }, at, gameDate: gameDateAt(T0, at), commanderId };
}

describe('logEvents', () => {
  it('adds each event to the logs of the Commanders who may perceive it, oldest first', () => {
    const state = logEvents(galaxy(), [
      event('mine', T0 + 1, A),
      event('theirs', T0 + 2, B),
      event('galaxy-wide', T0 + 3, null),
    ]);
    expect(state.eventLogs[A]?.map((e) => e.kind)).toEqual(['mine']);
    expect(state.eventLogs[B]?.map((e) => e.kind)).toEqual(['theirs']);
  });

  it('follows the visibility rules, and keeps nothing for ownerless Commanders', () => {
    const visibility = defineEventVisibility({ 'galaxy-wide': () => true });
    const state = logEvents(galaxy(), [event('galaxy-wide', T0 + 3, null)], visibility);
    expect(Object.keys(state.eventLogs).sort()).toEqual([A, B]);
    expect(logEvents(galaxy(), [event('for-c', T0, C)]).eventLogs).toEqual({});
  });

  it('returns the same state when nothing is logged', () => {
    const state = galaxy();
    expect(logEvents(state, [])).toBe(state);
    expect(logEvents(state, [event('galaxy-wide', T0, null)])).toBe(state);
  });

  it('keeps only the newest events up to the limit', () => {
    const limit = tuning.engine.eventLogLimit.value;
    let state = galaxy();
    for (let i = 0; i < limit + 7; i++) state = logEvents(state, [event('tick', T0 + i, A)]);
    const log = state.eventLogs[A] ?? [];
    expect(log).toHaveLength(limit);
    expect(log[0]?.at).toBe(T0 + 7);
    expect(log.at(-1)?.at).toBe(T0 + limit + 6);
  });
});

describe('the report view part', () => {
  it('lists the events after the stored last visit, and nothing at or before it', () => {
    const visited = T0 + MS_PER_HOUR;
    let state = galaxy();
    state = {
      ...state,
      commanders: { ...state.commanders, [A]: { ...placedCommander(A, T0), lastVisitAt: visited } },
    };
    state = logEvents(state, [
      event('before', T0 + 1, A),
      event('at-visit', visited, A),
      event('after', visited + 1, A),
      event('later', T0 + MS_PER_DAY, A),
    ]);
    const result = viewFor(state, A, T0 + 2 * MS_PER_DAY, VIEWS);
    expect(result.ok && result.view.parts.report).toEqual({
      since: visited,
      events: [event('after', visited + 1, A), event('later', T0 + MS_PER_DAY, A)],
    });
  });
});

describe('galaxy document version 6', () => {
  it('migrates a version 5 galaxy with empty event logs', () => {
    const v5 = { ...withoutKey(galaxy(), 'eventLogs'), schemaVersion: 5 };
    const migrated = migrate(GALAXY_DOCUMENT, v5);
    // Version 7 (AR-0101) then gives each Commander its departments, and version 9 (AR-0106)
    // each head's departure timer.
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 5,
      value: {
        ...galaxy(),
        sequence: expect.any(Number),
        departments: expect.any(Object),
        milestones: expect.any(Object),
        favor: expect.any(Object),
        timers: expect.any(Array),
      },
    });
  });
});

describe('the scenario runner', () => {
  it('logs events as the API does', () => {
    const run = runScenario(
      {
        schemaVersion: 1,
        generatorVersion: 1,
        name: 'event-log',
        description: 'A dev timer fires while Commander a is away.',
        seed: 'event-log',
        steps: [
          { step: 'add-commander', label: 'a' },
          {
            step: 'command',
            as: 'a',
            command: { type: 'dev-schedule', label: 'ping', afterGameHours: 6 },
          },
          { step: 'skip', by: { real: { hours: 2 } } },
        ],
      },
      T0,
      gameRules({ dev: true }),
    );
    if (!run.ok) throw new Error(run.error.message);
    expect(run.state.eventLogs[A]?.map((e) => e.kind)).toEqual([
      'dev-timer-scheduled',
      'dev-timer-fired',
    ]);
  });
});
