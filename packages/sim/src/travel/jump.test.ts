// Jumps (AR-0150; 0017, 0101, 0056 38g, travel.md): NT-9 from the jump table, 1–3 real minutes,
// cancellable before they fire, only with a repaired drive, within range; the preview warns before
// a jump that would leave less NT-9 than any jump.
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { nutrilliumOf, stockAt } from '../nutrillium/stock.js';
import { addNutrillium, takeNutrillium } from '../nutrillium/store.js';
import { gameRules } from '../rules/index.js';
import { distance } from '../space/shape.js';
import { galaxyOf, surveyedSystem, systemById } from '../survey/generation.js';
import { knowledgeOf } from '../survey/knowledge.js';
import { arrivalSystemOf } from '../survey/location.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { withJumpDrive } from './drive.js';
import { jumpTableCost, jumpTime, jumpTo } from './jump.js';
import { travelPart } from './view.js';
import { underWay, VESSEL_LOCATION, vesselOf } from './vessel.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const nt9 = (state: GalaxyState) => stockAt(nutrilliumOf(state, 'a'), state.advancedTo)['nt-9'];
const jump = (systemId: string) => ({ type: 'start-task', kind: 'jump', params: { systemId } });
const FOUR_MINUTES = 4 * 60_000;

function charted(state: GalaxyState): GalaxyState {
  const done = applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-milestone', commanderId: 'a', number: 2 },
    { now: T0 },
  );
  if (!done.ok) throw new Error(done.rejection.message);
  return done.state;
}

/** A galaxy with a repaired drive, the local star chart, 5 kg more NT-9, and the nearest star. */
function ready(seed: string, options: { readonly repaired?: boolean } = {}) {
  let state = charted(departmentsGalaxy(seed, ['a']));
  if (options.repaired !== false) state = withJumpDrive(state, 'a', { stage: 1, damaged: [] });
  state = addNutrillium(state, 'a', 'nt-9', 5, T0).state;
  const galaxy = galaxyOf(state);
  const home = systemById(galaxy, arrivalSystemOf(state, 'a'));
  if (home === undefined) throw new Error('no home');
  const near = galaxy.field
    .systemsWithin(home.position, 15)
    .map((s) => ({ s, ly: distance(s.position, home.position) }))
    .filter(({ s, ly }) => s.id !== home.id && ly <= 15)
    .sort((a, b) => a.ly - b.ly)[0];
  const far = galaxy.field
    .systemsWithin(home.position, 40)
    .map((s) => ({ s, ly: distance(s.position, home.position) }))
    .find(({ ly }) => ly > 15);
  if (near === undefined || far === undefined) throw new Error('no neighbors');
  return { state, home, near: near.s, nearLy: near.ly, far: far.s };
}

describe('the jump table and jump time (travel.md, 0101)', () => {
  it('charges the NT-9 table, row by row', () => {
    expect([0.4, 5, 5.1, 15, 15.1, 30, 50, 100, 250, 500, 1000].map(jumpTableCost)).toEqual([
      0.5, 0.5, 1, 1, 2, 2, 4, 8, 20, 50, 125,
    ]);
  });

  it('takes 1–3 real minutes, longer for longer jumps', () => {
    expect(toRealMs(jumpTime(0))).toBeCloseTo(60_000, 0);
    expect(toRealMs(jumpTime(1000))).toBeCloseTo(180_000, 0);
    const times = [1, 5, 15, 50, 250].map((ly) => toRealMs(jumpTime(ly)));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    for (const t of times) expect(t).toBeGreaterThan(60_000);
  });
});

describe('jumping (0017, 0101, 0056 38g)', () => {
  it('needs every damaged part repaired (no partial jumps)', () => {
    const { state, near } = ready('jump-broken', { repaired: false });
    const refused = send(world, state, jump(near.id), T0);
    expect(refused.ok || refused.rejection.message).toBe(
      'Repair the jump drive first: every damaged part must be fixed before a jump.',
    );
  }, 30_000);

  it('spends NT-9, takes minutes, and arrives near the new system’s stars, which it then knows', () => {
    const { state: base, home, near, nearLy } = ready('jump-go');
    const before = nt9(base);
    const started = must(world, base, jump(near.id), T0);
    expect(nt9(started.state)).toBeCloseTo(before - jumpTableCost(nearLy), 9);
    const task = underWay(started.state, 'a');
    expect(task?.kind).toBe('jump');
    expect((task?.endsAt ?? 0) - T0).toBeLessThanOrEqual(3 * 60_000 * 1.5);
    expect(VESSEL_LOCATION.locate(started.state, 'a')).toEqual({ systemId: home.id, bodyId: null });
    const arrived = advance(world, started.state, T0 + FOUR_MINUTES);
    expect(vesselOf(arrived.state, 'a')).toEqual({ systemId: near.id, bodyId: null });
    expect(knowledgeOf(arrived.state, 'a').systems[near.id]?.visited).toBe(true);
    // The system left behind (the arrival system, visited only by being there) stays visited.
    expect(knowledgeOf(arrived.state, 'a').systems[home.id]?.visited).toBe(true);
    expect(arrived.events.find((e) => e.kind === 'task-completed')?.data).toMatchObject({
      kind: 'jump',
      readouts: { arrived: near.id, from: home.id, nt9: jumpTableCost(nearLy) },
    });
  }, 30_000);

  it('gives every bit of NT-9 back if cancelled before it fires', () => {
    const { state: base, home, near } = ready('jump-cancel');
    const before = nt9(base);
    const started = must(world, base, jump(near.id), T0);
    const taskId = (
      started.events.find((e) => e.kind === 'task-started')?.data as { taskId: string }
    ).taskId;
    const cancelled = must(world, started.state, { type: 'cancel-task', taskId }, T0 + 30_000);
    expect(nt9(cancelled.state)).toBeCloseTo(before, 9);
    expect(vesselOf(cancelled.state, 'a').systemId).toBe(home.id);
    expect(underWay(cancelled.state, 'a')).toBeUndefined();
  }, 30_000);

  it('refuses stars out of range, its own system, and stars it can’t chart yet', () => {
    const { state, home, far } = ready('jump-refusals');
    const tooFar = send(world, state, jump(far.id), T0);
    expect(tooFar.ok || tooFar.rejection.message).toMatch(/the drive reaches 15 ly at stage 1\.$/);
    const own = send(world, state, jump(home.id), T0);
    expect(own.ok || own.rejection.message).toBe('The vessel is already in that system.');

    const unchartedState = addNutrillium(
      withJumpDrive(departmentsGalaxy('jump-uncharted', ['a']), 'a', { stage: 1, damaged: [] }),
      'a',
      'nt-9',
      5,
      T0,
    ).state;
    const target = ready('jump-uncharted').near;
    const blind = send(world, unchartedState, jump(target.id), T0);
    expect(blind.ok || blind.rejection.message).toMatch(/needs the local star chart/);
  }, 30_000);

  it('warns in the preview when only residual ore would be left (stranding risk)', () => {
    const { state: base, near, nearLy } = ready('jump-warning');
    const cost = jumpTableCost(nearLy);
    const plenty = jumpTo(base, 'a', near.id, T0);
    if (typeof plenty === 'string') throw new Error(plenty);
    expect(plenty.warning).toBeNull();
    expect(plenty.risk).toBe(0);
    const tight = takeNutrillium(base, 'a', 'nt-9', nt9(base) - cost - 0.2, T0);
    const last = jumpTo(tight, 'a', near.id, T0);
    if (typeof last === 'string') throw new Error(last);
    expect(last.left).toBeCloseTo(0.2, 3);
    expect(last.warning).toMatch(/less than any jump/);
    expect(last.warning).toMatch(/residual ore/);
    // The warning never stops the jump: the Commander decides.
    expect(send(world, tight, jump(near.id), T0).ok).toBe(true);
  }, 30_000);

  it('lets a Route lower the NT-9 cost, never raise it (E22 hook)', () => {
    const { state, near } = ready('jump-route');
    const cheaper = jumpTo(state, 'a', near.id, T0, { routeCost: () => 0.1 });
    const dearer = jumpTo(state, 'a', near.id, T0, { routeCost: () => 99, risk: () => 0.05 });
    if (typeof cheaper === 'string' || typeof dearer === 'string') throw new Error('no jump');
    expect(cheaper.nt9).toBe(0.1);
    expect(dearer.nt9).toBe(dearer.table);
    expect(dearer.risk).toBe(0.05);
  }, 30_000);

  it('can’t jump mid-course or mid-survey, and can’t plot a course mid-jump', () => {
    const { state: base, near } = ready('jump-busy');
    const planet = surveyedSystem(galaxyOf(base), arrivalSystemOf(base, 'a'))?.bodies.find(
      (b) => b.knownOnArrival,
    );
    if (planet === undefined) throw new Error('no planet');
    const coursing = must(
      world,
      base,
      {
        type: 'start-task',
        kind: 'plot-course',
        params: { bodyId: planet.id, drive: 'conventional-thrusters' },
      },
      T0,
    ).state;
    const midCourse = send(world, coursing, jump(near.id), T0);
    expect(midCourse.ok || midCourse.rejection.message).toBe('The vessel is already under way.');

    const jumping = must(world, base, jump(near.id), T0).state;
    const midJump = send(
      world,
      jumping,
      {
        type: 'start-task',
        kind: 'plot-course',
        params: { bodyId: planet.id },
      },
      T0,
    );
    expect(midJump.ok || midJump.rejection.message).toBe('The vessel is already under way.');
  }, 30_000);

  it('arrives once however far time jumps ahead', () => {
    const { state: base, near } = ready('jump-gap');
    const started = must(world, base, jump(near.id), T0).state;
    const later = advance(world, started, T0 + 7 * MS_PER_DAY);
    expect(vesselOf(later.state, 'a').systemId).toBe(near.id);
    expect(later.events.filter((e) => e.kind === 'task-completed')).toHaveLength(1);
  }, 30_000);
});

describe('jumps in the travel view part', () => {
  it('lists the stars in range, nearest first, with their previews, and the jump under way', () => {
    const { state: base, near, nearLy } = ready('jump-view');
    const part = travelPart(base, 'a', T0);
    expect(part.jumps[0]).toMatchObject({
      systemId: near.id,
      nt9: jumpTableCost(nearLy),
      risk: 0,
      warning: null,
      problem: null,
    });
    const lys = part.jumps.map((j) => j.ly);
    expect(lys).toEqual([...lys].sort((a, b) => a - b));
    expect(lys.every((ly) => ly <= 15)).toBe(true);
    expect(part.jumping).toBeNull();
    const jumping = travelPart(must(world, base, jump(near.id), T0).state, 'a', T0);
    expect(jumping.jumping).toMatchObject({ systemId: near.id });
    expect(jumping.jumps.every((j) => j.problem === 'The vessel is already under way.')).toBe(true);
  }, 30_000);
});
