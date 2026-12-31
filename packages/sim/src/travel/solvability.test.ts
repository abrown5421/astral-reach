// Travel and stranding solvability (AR-0153; 0061, 0062 92d, 0022): every generated system has a
// star within the first stage's range and residual ore enough to reach it, Nutrillium decay and
// incidents come out the same however time is advanced, and a stranded vessel always jumps again.
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { nutrilliumOf, stockAt } from '../nutrillium/stock.js';
import { addNutrillium, takeNutrillium } from '../nutrillium/store.js';
import { gameRules } from '../rules/index.js';
import { distance } from '../space/shape.js';
import { galaxyOf, systemById } from '../survey/index.js';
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
import { stageRange, withJumpDrive } from './drive.js';
import { jumpTableCost } from './jump-table.js';
import { crudeNt9, residualOreAt } from './residual.js';
import { strandedOf } from './stranding.js';
import { travelPart } from './view.js';
import { vesselOf, withVessel } from './vessel.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const FLOOR = tuning.residualOre.floor.value;
const BATCH = tuning.residualOre.crude.value.orePerJump;
const REGROWTH_REAL = toRealMs(tuning.residualOre.regrowth.value);
const BATCH_REAL = toRealMs(tuning.residualOre.batchTime.value);
const SEEDS = ['solvable-1', 'solvable-2', 'solvable-3'];
const refine = { type: 'start-task', kind: 'refine-residual-ore', params: {} };
const nt9 = (state: GalaxyState, at: number) => stockAt(nutrilliumOf(state, 'a'), at)['nt-9'];

/** A repaired, charted stage 1 vessel in `systemId` (the arrival system if left out), no NT-9. */
function strandedIn(seed: string, systemId?: string): GalaxyState {
  let state = departmentsGalaxy(seed, ['a']);
  const charted = applyAction(
    DEV_ACTIONS,
    state,
    { type: 'grant-dev-milestone', commanderId: 'a', number: 2 },
    { now: T0 },
  );
  if (!charted.ok) throw new Error(charted.rejection.message);
  state = withJumpDrive(charted.state, 'a', { stage: 1, damaged: [] });
  if (systemId !== undefined) state = withVessel(state, 'a', { systemId, bodyId: null });
  return takeNutrillium(state, 'a', 'nt-9', nt9(state, T0), T0);
}

describe('the residual ore guarantee across generated systems (0062 92d)', () => {
  it('starts every Commander with a star within the first stage’s range (no dead-end start)', () => {
    for (const seed of SEEDS) {
      const state = departmentsGalaxy(seed, ['a', 'b', 'c']);
      const galaxy = galaxyOf(state);
      for (const id of ['a', 'b', 'c']) {
        const home = systemById(galaxy, vesselOf(state, id).systemId);
        if (home === undefined) throw new Error('no arrival system');
        const near = galaxy.field
          .systemsWithin(home.position, stageRange(1))
          .filter((s) => s.id !== home.id && distance(s.position, home.position) <= stageRange(1));
        expect(near.length, `${seed} ${id}`).toBeGreaterThan(0);
      }
    }
  }, 120_000);

  it('lets residual ore alone reach the nearest star from every system a drive can reach', () => {
    // Reach is symmetric: a vessel only gets to a system from a star within its drive's range,
    // so the drive that brought it there reaches at least that far back out.
    const perBatch = crudeNt9(Math.min(BATCH, FLOOR));
    const worst = new Map<number, number>();
    let checked = 0;
    for (const seed of SEEDS) {
      const state = departmentsGalaxy(seed, ['a']);
      const galaxy = galaxyOf(state);
      const home = systemById(galaxy, vesselOf(state, 'a').systemId);
      if (home === undefined) throw new Error('no arrival system');
      for (const system of galaxy.field.systemsWithin(home.position, 150)) {
        expect(residualOreAt(state, system.id, T0)).toBe(FLOOR);
        const nearest = Math.min(
          ...galaxy.field
            .systemsWithin(system.position, stageRange(4))
            .filter((s) => s.id !== system.id)
            .map((s) => distance(s.position, system.position)),
        );
        const stage = [1, 2, 3, 4].find((n) => nearest <= stageRange(n));
        if (stage === undefined) continue; // no drive reaches it, so no vessel is ever there
        checked += 1;
        const batches = Math.ceil(jumpTableCost(nearest) / perBatch - 1e-9);
        worst.set(stage, Math.max(worst.get(stage) ?? 0, batches));
      }
    }
    expect(checked).toBeGreaterThan(100);
    const days = (batches: number) => (batches * Math.max(BATCH_REAL, REGROWTH_REAL)) / MS_PER_DAY;
    // From anywhere a first-stage drive reaches: two batches at most, a few real days.
    expect(worst.get(1)).toBeLessThanOrEqual(2);
    expect(days(worst.get(1) ?? 0)).toBeLessThanOrEqual(4);
    // Isolated systems only a later stage reaches cost more (a 30–50 ly jump is 4 kg, 8 batches):
    // slow, about 12 real days, but never stuck. Every stage still has a bounded way out.
    for (const [stage, batches] of worst) {
      expect(days(batches), `stage ${String(stage)}`).toBeLessThanOrEqual(30);
    }
  }, 120_000);
});

describe('Nutrillium catch-up (0002, 0102 N2)', () => {
  it('decays and has incidents the same whether advanced at once, hourly or at odd intervals', () => {
    let state = departmentsGalaxy('solvable-catch-up', ['a']);
    state = must(world, state, { type: 'set-vent-order', order: 'keep' }, T0).state;
    for (const [id, kg] of [
      ['nt-1', 3],
      ['nt-3', 2],
      ['nt-4', 2.5],
      ['nt-5', 1],
      ['nt-6', 1.5],
    ] as const) {
      state = addNutrillium(state, 'a', id, kg, T0, { byproduct: true }).state;
    }
    const end = T0 + 14 * MS_PER_DAY;
    const run = (steps: readonly number[]) => {
      let s = state;
      const events = [];
      for (const now of steps) {
        const step = advance(world, s, now);
        s = step.state;
        events.push(...step.events);
      }
      return { nutrillium: s.nutrillium, events: events.map((e) => [e.kind, e.data]) };
    };
    const atOnce = run([end]);
    const hourly = run(Array.from({ length: 14 * 24 }, (_, i) => T0 + (i + 1) * MS_PER_HOUR));
    const gaps = [7, 13, 29, 2, 41];
    const odd: number[] = [];
    for (let now = T0, i = 0; now < end; i += 1) {
      now = Math.min(end, now + (gaps[i % gaps.length] ?? 1) * MS_PER_HOUR);
      odd.push(now);
    }
    const irregular = run(odd);
    expect(atOnce.events.some(([kind]) => kind === 'nutrillium-incident')).toBe(true);
    expect(hourly).toEqual(atOnce);
    expect(irregular).toEqual(atOnce);
  }, 120_000);
});

describe('a stranded vessel always jumps again (0061, 0022)', () => {
  it.each(SEEDS)(
    'from the arrival system and a system beyond it (%s), with no crew',
    (seed) => {
      const home = strandedIn(seed);
      const neighbor = travelPart(home, 'a', T0).jumps[0];
      if (neighbor === undefined) throw new Error('no star in range');
      for (const start of [home, strandedIn(seed, neighbor.systemId)]) {
        let state = start;
        for (const department of ['mining-and-refining', 'engineering', 'telemetry'] as const) {
          state = withCrew(state, 'a', department, 0);
        }
        expect(strandedOf(state, 'a', T0)).not.toBeNull();
        let now = T0;
        for (let i = 0; i < 6 && strandedOf(state, 'a', now) !== null; i += 1) {
          const sent = send(world, state, refine, now);
          if (sent.ok) state = sent.state;
          now += 3 * MS_PER_DAY;
          state = advance(world, state, now).state;
        }
        expect(strandedOf(state, 'a', now)).toBeNull();
        const target = travelPart(state, 'a', now).jumps.find(
          (j) => j.affordable && j.problem === null,
        );
        if (target === undefined) throw new Error('no jump open');
        const jumped = send(
          world,
          state,
          { type: 'start-task', kind: 'jump', params: { systemId: target.systemId } },
          now,
        );
        expect(jumped.ok).toBe(true);
      }
    },
    120_000,
  );
});
