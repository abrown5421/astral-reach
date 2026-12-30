import { placedCommander } from '../galaxy/index.js';
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { BASE_VIEW_PARTS, defineViewParts, VIEWS, viewFor } from '../views/index.js';
import { departmentLevelCap, milestonesOf, unlocksOf } from '../milestones/index.js';
import { DEV_ACTIONS, DEV_VIEW_PARTS, devInterfaceOf } from './dev.js';

const T0 = 1_767_225_600_000;
const devViews = defineViewParts({ ...BASE_VIEW_PARTS, ...DEV_VIEW_PARTS });

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('dev-unlock-test'), 1, T0);
  return { ...state, commanders: { a: placedCommander('a', T0), b: placedCommander('b', T0) } };
}

function grant(state: GalaxyState, payload: Record<string, unknown>) {
  return applyAction(DEV_ACTIONS, state, { type: 'grant-dev-unlock', ...payload }, { now: T0 });
}

function award(state: GalaxyState, number: number, commanderId = 'a', now = T0) {
  const result = applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-milestone', commanderId, number },
    { now },
  );
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}

function granted(state: GalaxyState, payload: Record<string, unknown>): GalaxyState {
  const result = grant(state, payload);
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}

describe('the interface view part', () => {
  it('starts every Commander at the Vessel stage with no unlocks', () => {
    const view = viewFor(galaxy(), 'a', T0, VIEWS);
    if (!view.ok) throw new Error(view.error.message);
    expect(view.view.parts.interface).toEqual({ stage: 'vessel', unlocks: [] });
  });

  it('shows dev grants in dev builds: stages only rise, unlock keys are kept once', () => {
    let state = granted(galaxy(), { commanderId: 'a', stage: 'sector', unlock: 'dev-panel' });
    state = granted(state, { commanderId: 'a', stage: 'home-system', unlock: 'dev-panel' });
    state = granted(state, { commanderId: 'a', unlock: 'another-panel' });
    expect(devInterfaceOf(state, 'a')).toEqual({
      stage: 'sector',
      unlocks: ['dev-panel', 'another-panel'],
    });
    const a = viewFor(state, 'a', T0, devViews);
    const b = viewFor(state, 'b', T0, devViews);
    if (!a.ok || !b.ok) throw new Error('no view');
    expect(a.view.parts.interface).toEqual({
      stage: 'sector',
      unlocks: ['dev-panel', 'another-panel'],
    });
    expect(b.view.parts.interface).toEqual({ stage: 'vessel', unlocks: [] });
  });

  it('adds dev grants to what milestones give', () => {
    const awarded = award(galaxy(), 6);
    const state = granted(awarded, { commanderId: 'a', stage: 'home-system', unlock: 'dev-panel' });
    const a = viewFor(state, 'a', T0, devViews);
    if (!a.ok) throw new Error(a.error.message);
    expect(a.view.parts.interface).toEqual({
      stage: 'sector',
      unlocks: [...unlocksOf(state, 'a'), 'dev-panel'],
    });
  });

  it('refuses a grant with nothing in it, an unknown Commander, or a bad key or stage', () => {
    expect(grant(galaxy(), { commanderId: 'a' })).toMatchObject({
      ok: false,
      rejection: { code: 'VALIDATION' },
    });
    expect(grant(galaxy(), { commanderId: 'zed', unlock: 'x' })).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_FOUND' },
    });
    expect(grant(galaxy(), { commanderId: 'a', unlock: 'Not Kebab' }).ok).toBe(false);
    expect(grant(galaxy(), { commanderId: 'a', stage: 'planet' }).ok).toBe(false);
  });
});

describe('grant-dev-milestone (AR-0113)', () => {
  it('awards every milestone up to the number, in order, with their events', () => {
    const result = applyAction(
      DEV_ACTIONS,
      galaxy(),
      { type: 'grant-dev-milestone', commanderId: 'a', number: 4 },
      { now: T0 + 5 },
    );
    if (!result.ok) throw new Error(result.rejection.message);
    expect(milestonesOf(result.state, 'a').awarded).toEqual(
      [1, 2, 3, 4].map((number) => ({ number, at: T0 + 5 })),
    );
    const awards = result.events.filter((e) => e.kind === 'milestone-awarded');
    expect(awards.map((e) => e.data)).toEqual([
      { number: 1, id: 'expedition', name: 'Expedition', stage: 'vessel' },
      { number: 2, id: 'survey', name: 'Survey', stage: 'vessel' },
      { number: 3, id: 'landfall', name: 'Landfall', stage: 'home-system' },
      { number: 4, id: 'settlement', name: 'Settlement', stage: 'home-system' },
    ]);
    expect(departmentLevelCap(result.state, 'a')).toBe(2);
    expect(milestonesOf(result.state, 'b').awarded).toEqual([]);
  });

  it('keeps earlier awards and only rises', () => {
    const state = award(award(galaxy(), 2, 'a', T0), 5, 'a', T0 + 9);
    expect(milestonesOf(state, 'a').awarded.map((m) => m.at)).toEqual([
      T0,
      T0,
      T0 + 9,
      T0 + 9,
      T0 + 9,
    ]);
    const again = applyAction(
      DEV_ACTIONS,
      state,
      { type: 'grant-dev-milestone', commanderId: 'a', number: 3 },
      { now: T0 },
    );
    expect(again).toMatchObject({ ok: false, rejection: { code: 'INVALID_CONTEXT' } });
  });

  it('refuses an unknown Commander or a number off the ladder', () => {
    const send = (payload: Record<string, unknown>) =>
      applyAction(DEV_ACTIONS, galaxy(), { type: 'grant-dev-milestone', ...payload }, { now: T0 });
    expect(send({ commanderId: 'zed', number: 2 })).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_FOUND' },
    });
    expect(send({ commanderId: 'a', number: 22 }).ok).toBe(false);
    expect(send({ commanderId: 'a', number: 0 }).ok).toBe(false);
  });
});
