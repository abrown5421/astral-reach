// Stranding and residual ore (AR-0151; 0022, 0062 92a, 92d): every system's residual ore covers one
// short jump through A.R.I.'s crude protocol and regrows to its floor; a stranded Commander is told
// the ways out; stacked worst cases still leave a way to the next jump (0061).
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { nutrilliumOf, stockAt } from '../nutrillium/stock.js';
import { addNutrillium, takeNutrillium } from '../nutrillium/store.js';
import { gameRules } from '../rules/index.js';
import { arrivalSystemOf } from '../survey/location.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  withCrew,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { withJumpDrive } from './drive.js';
import { cheapestJump } from './jump-table.js';
import { crudeNt9, residualOreAt } from './residual.js';
import { nearestStar, strandedOf, STRANDED_EVENT } from './stranding.js';
import { travelPart } from './view.js';
import { vesselOf } from './vessel.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const FLOOR = tuning.residualOre.floor.value;
const BATCH = tuning.residualOre.crude.value.orePerJump;
const REGROWTH_REAL = toRealMs(tuning.residualOre.regrowth.value);
const refine = { type: 'start-task', kind: 'refine-residual-ore', params: {} };
const nt = (state: GalaxyState, id: 'nt-8' | 'nt-9') =>
  stockAt(nutrilliumOf(state, 'a'), state.advancedTo)[id];

function charted(state: GalaxyState, commanderId = 'a'): GalaxyState {
  const done = applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-milestone', commanderId, number: 2 },
    { now: T0 },
  );
  if (!done.ok) throw new Error(done.rejection.message);
  return done.state;
}

/** A repaired, charted vessel with every bit of its NT-9 gone. */
function stranded(seed: string, commanderIds: readonly string[] = ['a']): GalaxyState {
  let state = departmentsGalaxy(seed, commanderIds);
  for (const id of commanderIds) {
    state = withJumpDrive(charted(state, id), id, { stage: 1, damaged: [] });
    const held = stockAt(nutrilliumOf(state, id), T0)['nt-9'];
    state = takeNutrillium(state, id, 'nt-9', held, T0);
  }
  return state;
}

describe('residual ore (0022, 0062 92d)', () => {
  it('is in every system, enough through the crude protocol for one short jump', () => {
    const state = departmentsGalaxy('residual-floor', ['a']);
    expect(FLOOR).toBeGreaterThanOrEqual(BATCH);
    expect(crudeNt9(BATCH)).toBeGreaterThanOrEqual(cheapestJump());
    // About 180 kg of ore for one 0.5 kg jump (0062 92d).
    expect(BATCH).toBe(180);
    expect(crudeNt9(BATCH)).toBe(0.5);
    for (const systemId of [arrivalSystemOf(state, 'a'), 's-1-1:1-1:0', 'anywhere']) {
      expect(residualOreAt(state, systemId, T0)).toBe(FLOOR);
    }
  }, 30_000);

  it('is taken by the crude protocol, refunded on cancel, and regrows to its floor in about 1–2 real days', () => {
    const base = stranded('residual-regrow');
    const systemId = vesselOf(base, 'a').systemId;
    const started = must(world, base, refine, T0);
    expect(residualOreAt(started.state, systemId, T0)).toBeCloseTo(FLOOR - BATCH, 6);
    const taskId = (
      started.events.find((e) => e.kind === 'task-started')?.data as { taskId: string }
    ).taskId;
    const cancelled = must(world, started.state, { type: 'cancel-task', taskId }, T0);
    expect(residualOreAt(cancelled.state, systemId, T0)).toBe(FLOOR);

    const again = must(world, base, refine, T0).state;
    expect(residualOreAt(again, systemId, T0 + REGROWTH_REAL / 2)).toBeCloseTo(
      FLOOR - BATCH + FLOOR / 2,
      3,
    );
    expect(residualOreAt(again, systemId, T0 + REGROWTH_REAL)).toBe(FLOOR);
    expect(REGROWTH_REAL).toBeGreaterThanOrEqual(MS_PER_DAY);
    expect(REGROWTH_REAL).toBeLessThanOrEqual(2 * MS_PER_DAY);
  }, 30_000);

  it('is shared by everyone in the system (a public change)', () => {
    let state = stranded('residual-shared', ['a', 'b']);
    // Both arrived in their own systems; put b where a is.
    const here = vesselOf(state, 'a');
    state = { ...state, vessels: { ...state.vessels, b: here } };
    state = must(world, state, refine, T0, 'a').state;
    expect(residualOreAt(state, here.systemId, T0)).toBeCloseTo(FLOOR - BATCH, 6);
    const second = send(world, state, refine, T0, 'b');
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(residualOreAt(second.state, here.systemId, T0)).toBe(0);
    const third = send(world, second.state, refine, T0, 'a');
    expect(third.ok || third.rejection.message).toMatch(/residual ore here is spent/);
  }, 30_000);
});

describe('stranded (0022)', () => {
  it('isn’t stranded with a drive still under repair, or with NT-9 for the shortest jump', () => {
    const arriving = departmentsGalaxy('stranded-not', ['a']);
    expect(strandedOf(arriving, 'a', T0)).toBeNull();
    const fuelled = addNutrillium(stranded('stranded-not-2'), 'a', 'nt-9', 5, T0).state;
    expect(strandedOf(fuelled, 'a', T0)).toBeNull();
  }, 30_000);

  it('lists the ways out: residual ore always, a distress beacon from E31', () => {
    const state = stranded('stranded-ways');
    const nearest = nearestStar(state, 'a');
    const found = strandedOf(state, 'a', T0);
    expect(found).toMatchObject({
      nt9: 0,
      nearest: { systemId: nearest?.systemId },
      waysOut: [
        { kind: 'residual-ore', ore: FLOOR, floor: FLOOR, batchNt9: 0.5 },
        { kind: 'distress-beacon', available: false },
      ],
    });
    expect(travelPart(state, 'a', T0).stranded).toEqual(found);
  }, 30_000);

  it('tells the Commander when a jump leaves them stranded', () => {
    let state = stranded('stranded-event');
    const target = travelPart(state, 'a', T0).jumps[0];
    if (target === undefined) throw new Error('no star in range');
    state = addNutrillium(state, 'a', 'nt-9', target.nt9, T0).state;
    state = must(
      world,
      state,
      { type: 'start-task', kind: 'jump', params: { systemId: target.systemId } },
      T0,
    ).state;
    const arrived = advance(world, state, T0 + 5 * 60_000);
    const event = arrived.events.find((e) => e.kind === STRANDED_EVENT);
    expect(event?.data).toMatchObject({ systemId: target.systemId, nt9: 0 });
  }, 30_000);
});

describe('no unwinnable states (0061, 0062)', () => {
  it('reaches the next jump from residual ore alone, with no crew, no NT-8 and no NT-9', () => {
    let state = stranded('stranded-worst');
    state = takeNutrillium(state, 'a', 'nt-8', nt(state, 'nt-8'), T0);
    state = withCrew(state, 'a', 'mining-and-refining', 0);
    state = withCrew(state, 'a', 'engineering', 0);
    state = withCrew(state, 'a', 'telemetry', 0);
    expect(strandedOf(state, 'a', T0)).not.toBeNull();
    let now = T0;
    // Refine batches until a jump is affordable: at most a few, however slow.
    for (let i = 0; i < 6 && strandedOf(state, 'a', now) !== null; i += 1) {
      const sent = send(world, state, refine, now);
      if (sent.ok) state = sent.state;
      now += 3 * MS_PER_DAY;
      state = advance(world, state, now).state;
    }
    expect(strandedOf(state, 'a', now)).toBeNull();
    const target = travelPart(state, 'a', now).jumps[0];
    if (target === undefined) throw new Error('no star in range');
    const jumped = send(
      world,
      state,
      { type: 'start-task', kind: 'jump', params: { systemId: target.systemId } },
      now,
    );
    expect(jumped.ok).toBe(true);
  }, 60_000);

  it('resolves a batch and the regrowth left for weeks the same as when watched', () => {
    const base = must(world, stranded('residual-gap'), refine, T0).state;
    const end = T0 + 21 * MS_PER_DAY;
    const leap = advance(world, base, end);
    let watched = base;
    for (let now = T0 + 6 * MS_PER_HOUR; now <= end; now += 6 * MS_PER_HOUR) {
      watched = advance(world, watched, now).state;
    }
    expect(nt(leap.state, 'nt-9')).toBeCloseTo(0.5, 6);
    expect(nt(watched, 'nt-9')).toBeCloseTo(0.5, 6);
    expect(residualOreAt(leap.state, vesselOf(base, 'a').systemId, end)).toBe(FLOOR);
  }, 60_000);
});
