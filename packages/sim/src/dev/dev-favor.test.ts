// Dev favor changes (AR-0118, AR-0120): change-dev-favor goes through the favor change API,
// ripples included.

import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import {
  ATROCITY_EVENT,
  atrocitiesOf,
  FACTION_EMERGED_EVENT,
  favorOf,
  FAVOR_TIER_CHANGED_EVENT,
} from '../favor/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { DEV_ACTIONS } from './index.js';

const change = (payload: Record<string, unknown>) =>
  applyAction(
    DEV_ACTIONS,
    departmentsGalaxy('dev-favor'),
    { type: 'change-dev-favor', commanderId: 'a', ...payload },
    { now: T0 + 1 },
  );

describe('change-dev-favor (AR-0118)', () => {
  it('changes favor with the caps, logs it and reports tier changes', () => {
    const done = change({ holderId: 'crew', delta: -40 });
    if (!done.ok) throw new Error(done.rejection.message);
    expect(favorOf(done.state, 'a').holders['crew']?.value).toBe(42.86);
    expect(favorOf(done.state, 'a').log).toEqual([
      expect.objectContaining({ source: 'deliberate', reason: 'dev-change', requested: -40 }),
      // The Crew's rival, the A.R.I. Loyalists, gain 40 × 25% × 0.5.
      expect.objectContaining({ holderId: 'ari-loyalists', requested: 5, via: 'crew' }),
    ]);
    expect(done.events.map((e) => e.kind)).toContain(FAVOR_TIER_CHANGED_EVENT);
  });

  it('takes an ambient source and a reason', () => {
    const done = change({ holderId: 'ari', delta: 5, source: 'ambient', reason: 'dev-drift' });
    if (!done.ok) throw new Error(done.rejection.message);
    expect(favorOf(done.state, 'a').log[0]).toMatchObject({
      source: 'ambient',
      reason: 'dev-drift',
    });
  });

  it('refuses an unknown Commander or holder, and a Commander as holder', () => {
    const noCommander = change({ commanderId: 'z', holderId: 'crew', delta: 1 });
    expect(!noCommander.ok && noCommander.rejection.code).toBe('NOT_FOUND');
    const noHolder = change({ holderId: 'enclave-1', delta: 1 });
    expect(!noHolder.ok && noHolder.rejection.code).toBe('NOT_FOUND');
    const commander = change({ holderId: 'commander-b', delta: 1 });
    expect(!commander.ok && commander.rejection.code).toBe('VALIDATION');
  });
});

describe('emerge-dev-faction (AR-0121)', () => {
  it('fires a faction trigger once, with its event', () => {
    const done = applyAction(
      DEV_ACTIONS,
      departmentsGalaxy('dev-faction'),
      { type: 'emerge-dev-faction', commanderId: 'a', trigger: 'first-research-structure' },
      { now: T0 + 1 },
    );
    if (!done.ok) throw new Error(done.rejection.message);
    expect(favorOf(done.state, 'a').holders['academy']?.value).toBe(50);
    expect(done.events.map((e) => e.kind)).toContain(FACTION_EMERGED_EVENT);
    const again = applyAction(
      DEV_ACTIONS,
      done.state,
      { type: 'emerge-dev-faction', commanderId: 'a', trigger: 'first-research-structure' },
      { now: T0 + 2 },
    );
    expect(!again.ok && again.rejection.code).toBe('CONFLICT');
  });
});

describe('commit-dev-atrocity (AR-0124)', () => {
  it('records the Atrocity with its losses, and refuses a bad sector', () => {
    const atrocity = {
      type: 'commit-dev-atrocity',
      commanderId: 'a',
      kind: 'purge',
      victim: 'ari-loyalists',
    };
    const done = applyAction(
      DEV_ACTIONS,
      departmentsGalaxy('dev-atrocity'),
      { ...atrocity, sectorId: 's-0-0' },
      { now: T0 },
    );
    if (!done.ok) throw new Error(done.rejection.message);
    expect(atrocitiesOf(done.state, 'a')).toEqual([
      { kind: 'purge', victim: 'ari-loyalists', at: T0, sectorId: 's-0-0' },
    ]);
    expect(done.events.map((e) => e.kind)).toContain(ATROCITY_EVENT);
    const bad = applyAction(
      DEV_ACTIONS,
      departmentsGalaxy('dev-atrocity'),
      { ...atrocity, sectorId: 'sector-1' },
      { now: T0 },
    );
    expect(!bad.ok && bad.rejection.code).toBe('VALIDATION');
  });
});
