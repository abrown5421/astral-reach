// Retire Command (AR-0129; 0082 56g): a typed confirmation after a clear warning; the seed picks
// the heir, weighted by influence and favor; the civilization lives on as an Heir State; the
// history and the Chronicle record a retirement, not a fall.

import { describe, expect, it } from 'vitest';
import {
  applyFavorChanges,
  ARI_HOLDER,
  favorOf,
  markAriDefected,
  type InternalFactionType,
} from '../favor/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { departmentsGalaxy, send, T0, type DepartmentsWorld } from '../testing/departments-kit.js';
import {
  CIVILIZATIONS_PART,
  COMMAND_RETIRED_EVENT,
  commanderEnd,
  heirWeights,
  pickHeir,
  RETIRE_CONFIRMATION,
} from './index.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const galaxy = (text = 'retire') => departmentsGalaxy(text, ['a', 'b']);
const retire = (state: GalaxyState, confirmation?: string, now = T0) =>
  send(
    world,
    state,
    { type: 'retire-command', ...(confirmation === undefined ? {} : { confirmation }) },
    now,
    'a',
  );

/** Every faction of a's people shifted by `delta`. */
function shift(state: GalaxyState, delta: number): GalaxyState {
  const changes = Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([holderId]) => ({ holderId, delta }));
  return applyFavorChanges(state, 'a', changes, { source: 'deliberate', reason: 'test', now: T0 })
    .state;
}

describe('Retire Command (0082 56g)', () => {
  it('warns and changes nothing without the typed confirmation', () => {
    for (const confirmation of [undefined, '', 'retire', 'yes']) {
      const refused = retire(galaxy(), confirmation);
      expect(refused.ok ? null : refused.rejection.code).toBe('NOT_ALLOWED');
      expect(refused.ok ? '' : refused.rejection.message).toContain(RETIRE_CONFIRMATION);
      expect(commanderEnd(refused.state, 'a')).toBeUndefined();
    }
  });

  it('makes an Heir State, records a retirement and ends the command', () => {
    const sent = retire(galaxy(), RETIRE_CONFIRMATION);
    if (!sent.ok) throw new Error(sent.rejection.message);
    const end = commanderEnd(sent.state, 'a');
    expect(end).toMatchObject({ at: T0, fate: 'retired' });
    const heirState = sent.state.civilizations[end?.civilizationId as string];
    expect(heirState).toMatchObject({ kind: 'heir-state', fromCommanderId: 'a', formedAt: T0 });
    expect(['crew', 'ari-loyalists']).toContain(heirState?.heir);
    expect(sent.state.history.map((h) => [h.kind, h.commanderId])).toEqual([['retirement', 'a']]);
    const event = sent.events.find((e) => e.kind === COMMAND_RETIRED_EVENT);
    expect(event?.data).toEqual({ civilizationId: end?.civilizationId, heir: heirState?.heir });
    // Public, like a Successor State; the Chronicle's record is the Commander's end.
    expect(CIVILIZATIONS_PART.build(sent.state, 'b', T0).civilizations).toEqual([heirState]);
    expect(CIVILIZATIONS_PART.build(sent.state, 'a', T0).ended).toEqual(end);
  });

  it('stops the retired Commander’s commands, as a retirement, and no one else’s', () => {
    const sent = retire(galaxy(), RETIRE_CONFIRMATION);
    if (!sent.ok) throw new Error(sent.rejection.message);
    const again = retire(sent.state, RETIRE_CONFIRMATION, T0 + 1);
    expect(again.ok ? '' : again.rejection.message).toContain('You retired from command');
    const other = send(world, sent.state, { type: 'grant-amnesty' }, T0 + 1, 'b');
    expect(other.ok ? '' : other.rejection.message).not.toContain('retired');
  });

  it('is closed during a Collapse Crisis, so the one loss stays a loss', () => {
    let state = galaxy();
    for (let i = 0; i < 4; i += 1) state = shift(state, -100);
    expect(favorOf(state, 'a').collapse?.crisis).toBeDefined();
    const refused = retire(state, RETIRE_CONFIRMATION);
    expect(refused.ok ? null : refused.rejection.code).toBe('NOT_ALLOWED');
    expect(refused.ok ? '' : refused.rejection.message).toContain('Collapse Crisis');
  });
});

describe('the heir (0082 56g, Q108)', () => {
  it('is weighted by influence times favor', () => {
    const state = galaxy();
    const weights = heirWeights(state, 'a', T0);
    expect(weights.map((w) => w.type)).toEqual(['ari-loyalists', 'crew']);
    for (const w of weights) expect(w.weight).toBeGreaterThan(0);
    // Raising the Crew's favor raises its weight.
    const raised = applyFavorChanges(state, 'a', [{ holderId: 'crew', delta: 20 }], {
      source: 'deliberate',
      reason: 'test',
      now: T0,
    }).state;
    const crew = (s: GalaxyState) => heirWeights(s, 'a', T0).find((w) => w.type === 'crew');
    expect(crew(raised)?.weight).toBeGreaterThan(crew(state)?.weight as number);
  });

  it('is the seed’s pick: the same galaxy always names the same heir', () => {
    expect(pickHeir(galaxy('same'), 'a', T0)).toBe(pickHeir(galaxy('same'), 'a', T0));
  });

  it('follows the weights across many galaxies', () => {
    const counts = new Map<InternalFactionType, number>();
    let expected = 0;
    const runs = 300;
    for (let i = 0; i < runs; i += 1) {
      const state = galaxy(`heirs-${i}`);
      const weights = heirWeights(state, 'a', T0);
      const total = weights.reduce((sum, w) => sum + w.weight, 0);
      expected += (weights.find((w) => w.type === 'crew')?.weight ?? 0) / total;
      const heir = pickHeir(state, 'a', T0) as InternalFactionType;
      counts.set(heir, (counts.get(heir) ?? 0) + 1);
    }
    const crewShare = (counts.get('crew') ?? 0) / runs;
    expect(Math.abs(crewShare - expected / runs)).toBeLessThan(0.1);
    expect(counts.get('ari-loyalists') ?? 0).toBeGreaterThan(0);
  });

  it('leaves out the A.R.I. Loyalists once the Commander defected', () => {
    const defected = markAriDefected(galaxy(), 'a', T0);
    expect(favorOf(defected, 'a').holders[ARI_HOLDER]?.ariDefected).toBe(true);
    expect(heirWeights(defected, 'a', T0).map((w) => w.type)).toEqual(['crew']);
    expect(pickHeir(defected, 'a', T0)).toBe('crew');
  });
});
