// The underground, suppression and the purge (AR-0123; 0079 63f, 0099 F5).

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  addFavorHolder,
  applyFavorChanges,
  ATROCITY_EVENT,
  atrocitiesOf,
  emergeFaction,
  favorOf,
  favorWith,
  goUnderground,
  oneTierFloor,
  purgePopulationLoss,
  purgeWarning,
  sabotageHalted,
  troubleModifier,
  UNDERGROUND_PURGED_EVENT,
  UNDERGROUND_SUPPRESSED_EVENT,
  undergroundOf,
} from './index.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const value = (state: GalaxyState, id: string, at = T0) => favorWith(state, 'a', id, at) as number;

/** After defection, with the Colonists, Guard and Remembrance, an Enclave, and the Loyalists Unfriendly. */
function defected(): GalaxyState {
  let state = departmentsGalaxy('purge');
  for (const trigger of [
    'first-wave-woken',
    'first-defense-force',
    'first-death-care-structure',
  ] as const) {
    state = emergeFaction(state, 'a', trigger, T0).state;
  }
  state = addFavorHolder(state, 'a', 'enclave-1', 'enclave', 50, T0);
  // Two steps: one event drops a faction at most one tier. The Loyalists end Unfriendly.
  for (let i = 0; i < 2; i++) {
    state = applyFavorChanges(state, 'a', [{ holderId: 'ari-loyalists', delta: -30 }], {
      source: 'deliberate',
      reason: 'test',
      now: T0,
    }).state;
  }
  return goUnderground(state, 'a', T0).state;
}

describe('suppression (0079 63f)', () => {
  it('halts sabotage and is recorded as tyrannical conduct', () => {
    const state = defected();
    expect(troubleModifier(state, 'a', 'sabotage', T0).strength).toBeGreaterThan(0);
    const done = must(world, state, { type: 'suppress-underground' }, T0);
    expect(undergroundOf(done.state, 'a')?.suppressedAt).toBe(T0);
    expect(sabotageHalted(done.state, 'a')).toBe(true);
    expect(troubleModifier(done.state, 'a', 'sabotage', T0).strength).toBe(0);
    expect(done.events).toContainEqual(
      expect.objectContaining({
        kind: UNDERGROUND_SUPPRESSED_EVENT,
        data: { holderId: 'ari-loyalists', conduct: 'tyrannical' },
      }),
    );
  });

  it('needs an underground', () => {
    const sent = send(world, departmentsGalaxy('open'), { type: 'suppress-underground' }, T0);
    expect(!sent.ok && sent.rejection.code).toBe('NOT_ALLOWED');
  });
});

describe('the purge (0079 63f, 0099 F5)', () => {
  it('is refused before defection', () => {
    const sent = send(
      world,
      departmentsGalaxy('open'),
      { type: 'purge-underground', confirm: true },
      T0,
    );
    expect(!sent.ok && sent.rejection.code).toBe('NOT_ALLOWED');
  });

  it('asks for confirmation with a warning that spells out every cost', () => {
    const sent = send(world, defected(), { type: 'purge-underground' }, T0);
    expect(!sent.ok && sent.rejection.code).toBe('NOT_ALLOWED');
    expect(!sent.ok && sent.rejection.message).toBe(purgeWarning());
    for (const cost of [
      'Atrocity',
      'drops a tier',
      'Guard',
      'Remembrance',
      '90 game years',
      'enforcement',
      'protected floor',
      'tyrannical',
    ]) {
      expect(purgeWarning()).toContain(cost);
    }
  });

  it('drops every faction one tier, the Guard excepted, and costs everyone else 20', () => {
    const state = defected();
    const done = must(world, state, { type: 'purge-underground', confirm: true }, T0);
    for (const id of ['crew', 'colonists', 'remembrance']) {
      expect(value(done.state, id)).toBeCloseTo(oneTierFloor(value(state, id)), 9);
    }
    expect(value(done.state, 'guard')).toBeCloseTo(value(state, 'guard') + 3, 9);
    expect(value(done.state, 'ari')).toBeCloseTo(value(state, 'ari') - 20, 9);
    expect(value(done.state, 'enclave-1')).toBeCloseTo(30, 9);
    expect(tuning.favor.purgeGuardGain.value).toBe(3);
  });

  it('is an Atrocity, ends the underground and its sabotage for good', () => {
    const done = must(world, defected(), { type: 'purge-underground', confirm: true }, T0);
    const favor = favorOf(done.state, 'a');
    expect(Object.keys(favor.holders)).not.toContain('ari-loyalists');
    expect(favor.underground).toBeUndefined();
    expect(favor.purgedAt).toBe(T0);
    expect(sabotageHalted(done.state, 'a')).toBe(true);
    expect(atrocitiesOf(done.state, 'a')).toEqual([
      { kind: 'purge', victim: 'ari-loyalists', at: T0, sectorId: 's-0-0' },
    ]);
    const kinds = done.events.map((e) => e.kind);
    expect(kinds).toContain(ATROCITY_EVENT);
    expect(done.events).toContainEqual(
      expect.objectContaining({
        kind: UNDERGROUND_PURGED_EVENT,
        data: expect.objectContaining({ holderId: 'ari-loyalists', ariEnforcementSurge: true }),
      }),
    );
    // Purged once: there is nothing left to purge.
    const again = send(world, done.state, { type: 'purge-underground', confirm: true }, T0);
    expect(!again.ok && again.rejection.code).toBe('NOT_ALLOWED');
    expect(goUnderground(done.state, 'a', T0).state).toBe(done.state);
  });

  it('keeps the Remembrance and the Colonists angrier for 90 game years', () => {
    const done = must(world, defected(), { type: 'purge-underground', confirm: true }, T0);
    const shifts = (id: string) => favorOf(done.state, 'a').holders[id]?.restShifts;
    const until = T0 + toRealMs(gameYears(90));
    expect(shifts('remembrance')).toEqual([{ by: -15, until }]);
    expect(shifts('colonists')).toEqual([{ by: -10, until }]);
    // The Remembrance fades toward 35 now, not 50.
    const later = T0 + toRealMs(gameYears(60));
    expect(value(done.state, 'remembrance', later)).toBeLessThan(36);
  });

  it('kills the Loyalists’ share of the people, never below the protected floor', () => {
    expect(purgePopulationLoss(1_000, 0.2, 100)).toBe(200);
    expect(purgePopulationLoss(1_000, 0.2, 900)).toBe(100);
    expect(purgePopulationLoss(1_000, 0.2, 1_000)).toBe(0);
    expect(purgePopulationLoss(50, 0.5, 100)).toBe(0);
  });
});
