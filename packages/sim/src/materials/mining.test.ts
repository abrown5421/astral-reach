// Mining (AR-0155; 0038 67f–67g, 0073 75a, 75c, 75g).
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { availableNutrillium } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import type { Deposit } from '../space/index.js';
import { galaxyOf, recordSurvey, surveyedSystem } from '../survey/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { residualOreAt, VESSEL_LOCATION, vesselOf, withVessel } from '../travel/index.js';
import { material } from './catalog.js';
import { faceAt, fullFace, takeFromFace, type DepositSite } from './faces.js';
import { workable } from './mining.js';
import { miningPart } from './mining-view.js';
import { cargoAmount, cargoFree, loadCargo } from './stockpile.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

interface Mine {
  readonly state: GalaxyState;
  readonly site: DepositSite;
}

/** Commanders orbiting a body in the arrival system, its deposits surveyed, one picked by `pick`. */
function atDeposit(seed: string, pick: (d: Deposit) => boolean, ids = ['a']): Mine {
  let state = departmentsGalaxy(seed, ids);
  const systemId = vesselOf(state, 'a').systemId;
  const system = surveyedSystem(galaxyOf(state), systemId);
  if (system === undefined) throw new Error('no system');
  for (const body of system.bodies) {
    const deposit = system.bodyDetail(body.id)?.deposits.find(pick);
    if (deposit === undefined) continue;
    for (const id of ids) {
      state = recordSurvey(state, id, systemId, body.id, 2, 1);
      state = withVessel(state, id, { systemId, bodyId: body.id });
    }
    return { state, site: { systemId, bodyId: body.id, deposit } };
  }
  throw new Error('no such deposit');
}

const mine = (
  site: DepositSite,
  policy: 'sustainable' | 'strip' = 'sustainable',
  blastingCharge = false,
) => ({
  type: 'start-task',
  kind: 'mine-deposit',
  params: { bodyId: site.bodyId, depositId: site.deposit.id, policy, blastingCharge },
});

const batch = tuning.mining.batchTime.value;

/** Advances to when the Commander's last started task ends: faces regrow, so tests read them then. */
function finish(state: GalaxyState, commanderId = 'a') {
  const running = state.tasks[commanderId]?.running ?? [];
  const end = Math.max(...running.map((t) => t.endsAt));
  return { ...advance(world, state, end), end };
}
/** Long enough for any batch to finish (2 real hours base, slower with no crew). */
const LATER = T0 + 2 * MS_PER_DAY;

describe('mining a deposit (0038 67g)', () => {
  it('loads one batch into the cargo hold and draws down the shared face', () => {
    const { state, site } = atDeposit('mine-basic', (d) => d.material === 'iron-ore');
    const started = must(world, state, mine(site), T0);
    const done = finish(started.state);
    const rarity = material('iron-ore').rarity as 'common';
    const expected =
      Math.round(tuning.mining.batch.value[rarity] * site.deposit.richness * 1000) / 1000;
    expect(cargoAmount(done.state, 'a', 'iron-ore')).toBeCloseTo(expected, 3);
    expect(faceAt(done.state, site, done.end)).toBeCloseTo(fullFace(site) - expected, 3);
    expect(done.events.find((e) => e.kind === 'task-completed')?.data).toMatchObject({
      kind: 'mine-deposit',
      readouts: { material: 'iron-ore', policy: 'sustainable' },
    });
    expect(batch).toBeGreaterThan(0);
  }, 60_000);

  it('needs the vessel orbiting the body and a detailed survey', () => {
    const { state, site } = atDeposit('mine-where', (d) => d.material === 'iron-ore');
    const away = withVessel(state, 'a', { systemId: site.systemId, bodyId: null });
    const notThere = send(world, away, mine(site), T0);
    expect(notThere.ok || notThere.rejection.message).toBe(
      'The vessel must be orbiting it first: plot a course there.',
    );
    const unsurveyed = departmentsGalaxy('mine-where', ['a']);
    const blind = send(
      world,
      withVessel(unsurveyed, 'a', { systemId: site.systemId, bodyId: site.bodyId }),
      mine(site),
      T0,
    );
    expect(blind.ok || blind.rejection.message).toMatch(
      /^A detailed survey of .* finds its deposits first\.$/,
    );
  }, 60_000);

  it('yields more with level, the best plot and a Blasting Charge, and more again stripping', () => {
    const { state, site } = atDeposit('mine-factors', (d) => d.material === 'iron-ore');
    const target = { state, site };
    const own = state.departments['a'];
    if (own === undefined) throw new Error('no departments');
    const leveled: GalaxyState = {
      ...state,
      departments: {
        ...state.departments,
        a: { ...own, 'mining-and-refining': { ...own['mining-and-refining'], level: 3 } },
      },
    };
    const kg = (s: GalaxyState, policy: 'sustainable' | 'strip') =>
      miningPart(s, 'a', T0, VESSEL_LOCATION)
        .deposits.find((d) => d.depositId === site.deposit.id)
        ?.options.find((o) => o.policy === policy)?.kg ?? 0;
    const base = kg(target.state, 'sustainable');
    expect(kg(leveled, 'sustainable')).toBeCloseTo(base * 1.4, 2);
    expect(kg(target.state, 'strip')).toBeCloseTo(base * 1.5, 2);

    // A Blasting Charge takes 0.05 kg NT-1 and gives a quarter more.
    const charged = applyAction(
      DEV_ACTIONS,
      state,
      { type: 'grant-dev-nutrillium', commanderId: 'a', behavior: 'nt-1', amount: 1 },
      { now: T0 },
    );
    if (!charged.ok) throw new Error(charged.rejection.message);
    const started = must(world, charged.state, mine(site, 'sustainable', true), T0);
    expect(availableNutrillium(started.state, 'a', 'nt-1', T0)).toBeCloseTo(0.95, 3);
    const done = advance(world, started.state, LATER);
    expect(cargoAmount(done.state, 'a', 'iron-ore')).toBeCloseTo(base * 1.25, 2);
  }, 60_000);

  it('stops sustainable mining at half the face; strip works it down to nothing', () => {
    const { state, site } = atDeposit('mine-policy', (d) => d.material === 'iron-ore');
    const full = fullFace(site);
    // At half the face, sustainable mining is refused.
    const half = takeFromFace(state, site, full / 2, T0);
    const refused = send(world, half, mine(site), T0);
    expect(refused.ok || refused.rejection.message).toBe(
      'Mining more Iron Ore here would strip the face. Strip it, or wait for it to recover.',
    );
    // Just above half, it takes only what's above half when the batch ends (the face regrew a
    // little meanwhile), at most a batch.
    const batchKg =
      miningPart(state, 'a', T0, VESSEL_LOCATION).deposits.find(
        (d) => d.depositId === site.deposit.id,
      )?.options[0]?.kg ?? 0;
    const nearHalf = takeFromFace(state, site, full / 2 - 10, T0);
    const done = finish(must(world, nearHalf, mine(site), T0).state);
    const above = workable(nearHalf, site, 'sustainable', done.end);
    const took = cargoAmount(done.state, 'a', 'iron-ore');
    expect(took).toBeCloseTo(Math.min(above, batchKg), 3);
    expect(faceAt(done.state, site, done.end)).toBeGreaterThanOrEqual(full / 2 - 1e-3);
    // Strip mining goes on to the end of the face.
    const bare = takeFromFace(done.state, site, faceAt(done.state, site, done.end) - 5, done.end);
    const stripped = finish(must(world, bare, mine(site, 'strip'), done.end).state);
    expect(faceAt(stripped.state, site, stripped.end)).toBe(0);
    const worked = send(world, stripped.state, mine(site, 'strip'), stripped.end);
    expect(worked.ok || worked.rejection.message).toBe(
      'The accessible face of this Iron Ore deposit is worked out for now.',
    );
  }, 60_000);

  it('shares the face: one Commander’s mining leaves less for the next (0073 75g)', () => {
    const { state, site } = atDeposit('mine-shared', (d) => d.material === 'iron-ore', ['a', 'b']);
    const a = must(world, state, mine(site, 'strip'), T0);
    const both = must(world, a.state, mine(site, 'strip'), T0, 'b');
    const done = finish(both.state, 'b');
    const taken =
      cargoAmount(done.state, 'a', 'iron-ore') + cargoAmount(done.state, 'b', 'iron-ore');
    expect(taken).toBeGreaterThan(0);
    expect(faceAt(done.state, site, done.end)).toBeCloseTo(fullFace(site) - taken, 0);
    // Everyone sees the same face.
    const share = (id: string) =>
      miningPart(done.state, id, done.end, VESSEL_LOCATION).deposits.find(
        (d) => d.depositId === site.deposit.id,
      )?.face;
    expect(share('a')).toBe(share('b'));
    expect(share('a')).toBeLessThan(1);
  }, 60_000);

  it('loads only what fits; refuses to start with the hold full', () => {
    const { state, site } = atDeposit('mine-full', (d) => d.material === 'iron-ore');
    const nearlyFull = loadCargo({ ...state, stockpiles: {} }, 'a', 'basalt', 1995).state;
    const done = finish(must(world, nearlyFull, mine(site), T0).state);
    expect(cargoAmount(done.state, 'a', 'iron-ore')).toBeCloseTo(5, 3);
    expect(faceAt(done.state, site, done.end)).toBeCloseTo(fullFace(site) - 5, 3);
    expect(cargoFree(done.state, 'a')).toBe(0);
    const full = send(world, done.state, mine(site), done.end);
    expect(full.ok || full.rejection.message).toBe('The cargo hold is full.');
  }, 60_000);

  it('mines residual-grade Nutrillium ore from the system’s residual stock (AR-0151), kept by grade', () => {
    const { state, site } = atDeposit('mine-residual', (d) => d.grade === 'residual');
    const started = must(world, state, mine(site, 'strip'), T0);
    const end = started.state.tasks['a']?.running[0]?.endsAt ?? 0;
    const done = advance(world, started.state, end);
    const ore = cargoAmount(done.state, 'a', 'nutrillium-ore-residual');
    expect(ore).toBeGreaterThan(0);
    expect(residualOreAt(done.state, site.systemId, end)).toBeCloseTo(
      tuning.residualOre.floor.value - ore,
      3,
    );
  }, 60_000);
});
