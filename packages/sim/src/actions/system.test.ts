import { describe, expect, it } from 'vitest';
import { withoutKey } from '../testing/without-key.js';
import { applyCommand, defineCommandRegistry } from '../commands/index.js';
import { DEV_ACTIONS, DEV_COMMAND_DEFINITIONS } from '../dev/dev.js';
import { startingFavor } from '../favor/index.js';
import {
  createGalaxyState,
  GALAXY_DOCUMENT,
  placedCommander,
  type GalaxyState,
} from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { migrate } from '../storage/index.js';
import { applyAction } from './framework.js';
import { SYSTEM_ACTIONS } from './system.js';

const T0 = 1_767_225_600_000;
const ACCOUNT = 'account-11111111111111111111111111111111';

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('system-actions'), 1, T0);
  return {
    ...state,
    commanders: {
      a: { ...placedCommander('a', T0), accountId: ACCOUNT },
      b: placedCommander('b', T0),
    },
  };
}

const ownerless = { type: 'mark-commander-ownerless', commanderId: 'a' };

describe('mark-commander-ownerless', () => {
  it('marks the Commander ownerless, keeps it in the galaxy, and reports a system event', () => {
    const result = applyAction(SYSTEM_ACTIONS, galaxy(), ownerless, { now: T0 + 5 });
    if (!result.ok) throw new Error(result.rejection.message);
    // Its status follows, and the link to the gone account is dropped (AR-0092).
    expect(result.state.commanders['a']).toEqual({
      ...placedCommander('a', T0),
      status: 'ownerless',
      ownerlessSince: T0 + 5,
    });
    expect(result.state.commanders['b']).toEqual(placedCommander('b', T0));
    expect(result.events.map((e) => [e.kind, e.data])).toEqual([
      ['system', { action: 'mark-commander-ownerless', payload: { commanderId: 'a' } }],
      ['commander-ownerless', { commanderId: 'a' }],
    ]);
  });

  it('changes nothing for a Commander already ownerless, so a retry is safe', () => {
    const once = applyAction(SYSTEM_ACTIONS, galaxy(), ownerless, { now: T0 + 5 });
    if (!once.ok) throw new Error(once.rejection.message);
    const twice = applyAction(SYSTEM_ACTIONS, once.state, ownerless, { now: T0 + 9 });
    if (!twice.ok) throw new Error(twice.rejection.message);
    expect(twice.state.commanders['a']?.ownerlessSince).toBe(T0 + 5);
  });

  it('refuses a Commander not in the galaxy', () => {
    const result = applyAction(
      SYSTEM_ACTIONS,
      galaxy(),
      { type: 'mark-commander-ownerless', commanderId: 'zed' },
      { now: T0 },
    );
    expect(result.ok ? 'ok' : result.rejection.code).toBe('NOT_FOUND');
  });

  it('is never a command or a dev action', () => {
    const asCommand = applyCommand(
      defineCommandRegistry(DEV_COMMAND_DEFINITIONS),
      galaxy(),
      ownerless,
      {
        now: T0,
        commanderId: 'a',
      },
    );
    expect(asCommand.ok ? 'ok' : asCommand.rejection.code).toBe('UNKNOWN_COMMAND');
    const asDev = applyAction(DEV_ACTIONS, galaxy(), ownerless, { now: T0 });
    expect(asDev.ok ? 'ok' : asDev.rejection.code).toBe('UNKNOWN_COMMAND');
  });
});

describe('galaxy document version 2', () => {
  it('migrates a version 1 galaxy: every Commander stays owned', () => {
    const { enrollment, ...rest } = galaxy();
    const current = withoutKey(withoutKey(rest, 'commanders'), 'templateVersion');
    const v1 = {
      ...current,
      schemaVersion: 1,
      commanders: { a: { id: 'a', joinedAt: T0 }, b: { id: 'b', joinedAt: T0 } },
    };
    const migrated = migrate(GALAXY_DOCUMENT, v1);
    if (!migrated.ok) throw new Error(migrated.error.message);
    expect(migrated.fromVersion).toBe(1);
    // Through version 2 (owned Commanders), 3 (AR-0063: template version 1), 4 (AR-0091: closed
    // since its start), 5 (AR-0092: active, times at the galaxy's latest), 6 (AR-0098: empty
    // event logs), 7 (AR-0101: departments, nine heads each), 8 (AR-0102: no tasks yet) and 9
    // (AR-0106: head traits, and a departure timer for each head) and 10 (AR-0112: Expedition,
    // awarded when each joined).
    expect(migrated.value).toEqual({
      ...current,
      schemaVersion: GALAXY_DOCUMENT.currentVersion,
      sequence: current.sequence + 36,
      departments: { a: expect.any(Object), b: expect.any(Object) },
      milestones: {
        a: { awarded: [{ number: 1, at: T0 }], closed: 0 },
        b: { awarded: [{ number: 1, at: T0 }], closed: 0 },
      },
      // Version 12 (AR-0118): starting favor, set when each joined.
      favor: { a: startingFavor(T0), b: startingFavor(T0) },
      timers: expect.any(Array),
      templateVersion: 1,
      enrollment,
      commanders: { a: placedCommander('a', T0), b: placedCommander('b', T0) },
    });
  });
});
