// Test batches and Science's analysis (AR-0158; 0060 40a, R4, R5, 40d, 40h).
import { describe, expect, it } from 'vitest';
import { departmentsOf } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { cargoAmount, gradedOre, loadCargo } from '../materials/index.js';
import { NUTRILLIUM_IDS, nutrilliumOf, stockAt, type NutrilliumId } from '../nutrillium/index.js';
import { createRng, type Rng } from '../rng/index.js';
import { gameRules } from '../rules/index.js';
import { rootSeed } from '../seed/index.js';
import { ORE_GRADES } from '../space/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import { analyzeProblem } from './analyze.js';
import { landscapeOf } from './galaxy-landscape.js';
import { refine, STEPS, type Settings } from './landscape.js';
import { RefineryGradeSchema } from './refinery-schema.js';
import { refineryPart } from './refinery-view.js';
import { hintsFor, incidentChance, refineryOf, stepsToPeak } from './test-batch.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

const MINUTE = 60_000;

/** A Commander with standard Nutrillium ore in the hold, departments at `level`. */
function refiner(seed: string, level = 1, ore = 40): GalaxyState {
  const state = loadCargo(departmentsGalaxy(seed), 'a', gradedOre('standard'), ore).state;
  return level === 1 ? state : withLevels(state, level);
}

function withLevels(state: GalaxyState, level: number, which = ['mining-and-refining']) {
  const own = departmentsOf(state, 'a');
  if (own === undefined) throw new Error('no departments');
  const raised = Object.fromEntries(
    Object.entries(own).map(([id, d]) => [id, which.includes(id) ? { ...d, level } : d]),
  );
  return { ...state, departments: { ...state.departments, a: raised } } as unknown as GalaxyState;
}

const testBatch = (settings: Settings, target: NutrilliumId = 'nt-9', ore = 4) => ({
  type: 'start-task',
  kind: 'test-batch',
  params: { settings, ore, grade: 'standard', target },
});

function finish(state: GalaxyState) {
  const running = state.tasks['a']?.running ?? [];
  const end = Math.max(...running.map((t) => t.endsAt));
  return { ...advance(world, state, end), end };
}

const MIDDLE: Settings = { temperature: 4, fieldStrength: 4, gravityGradient: 4 };

describe('a test batch (0060 40a, R4)', () => {
  it('spends a little ore and about half an hour, and reads out the landscape’s spectrum', () => {
    const state = refiner('batch-basic');
    const started = must(world, state, testBatch(MIDDLE, 'nt-7'), T0);
    expect(cargoAmount(started.state, 'a', gradedOre('standard'))).toBeCloseTo(36, 6);
    const task = started.state.tasks['a']?.running[0];
    const minutes = ((task?.endsAt ?? 0) - T0) / MINUTE;
    expect(minutes).toBeGreaterThanOrEqual(20);
    expect(minutes).toBeLessThanOrEqual(40);
    const done = finish(started.state);
    const expected = refine(landscapeOf(state), MIDDLE, 4, 'standard');
    const record = refineryOf(done.state, 'a').tests;
    expect(record).toHaveLength(1);
    expect(record[0]).toMatchObject({
      settings: MIDDLE,
      target: 'nt-7',
      grade: 'standard',
      ore: 4,
    });
    if (record[0]?.incident === true) return; // nt-7 in the middle never flares (below)
    expect(record[0]?.shares).toEqual(expected.spectrum.map((l) => l.share));
    // The target behavior goes to the stock.
    const nt7 = expected.spectrum.find((l) => l.behavior === 'nt-7')?.kg ?? 0;
    const before = stockAt(nutrilliumOf(state, 'a'), T0)['nt-7'];
    expect(stockAt(nutrilliumOf(done.state, 'a'), done.end)['nt-7']).toBeCloseTo(before + nt7, 3);
  });

  it('needs the ore in the hold, 2–5 kg of it', () => {
    const empty = departmentsGalaxy('batch-empty');
    const refused = send(world, empty, testBatch(MIDDLE), T0);
    expect(refused.ok).toBe(false);
    const state = refiner('batch-size');
    expect(send(world, state, testBatch(MIDDLE, 'nt-9', 1), T0).ok).toBe(false);
    expect(send(world, state, testBatch(MIDDLE, 'nt-9', 6), T0).ok).toBe(false);
  });

  it('vents unstable byproducts by the vent order (40d)', () => {
    const state = must(
      world,
      refiner('batch-vent'),
      { type: 'set-vent-order', order: 'vent-all' },
      T0,
    ).state;
    const done = finish(must(world, state, testBatch(MIDDLE, 'nt-7'), T0).state);
    const stock = stockAt(nutrilliumOf(done.state, 'a'), done.end);
    for (const id of ['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-5', 'nt-6'] as const) {
      expect(stock[id] ?? 0, id).toBe(0);
    }
  });

  it('keeps the most recent batches for the board, newest first in the view', () => {
    let state = refiner('batch-history', 1, 200);
    const keep = tuning.refining.testBatch.value.history;
    let now = T0;
    for (let i = 0; i < keep + 2; i += 1) {
      const settings = { ...MIDDLE, temperature: 1 + (i % STEPS) };
      const done = finish(must(world, state, testBatch(settings, 'nt-7', 2), now).state);
      state = done.state;
      now = done.end;
    }
    expect(refineryOf(state, 'a').tests).toHaveLength(keep);
    const view = refineryPart(state, 'a');
    expect(view.tests).toHaveLength(keep);
    expect(view.tests[0]?.at).toBeGreaterThan(view.tests[keep - 1]?.at ?? Infinity);
    expect(view.tests[0]?.spectrum.map((l) => l.behavior)).toEqual([...NUTRILLIUM_IDS]);
    expect(view.ore.find((o) => o.grade === 'standard')?.kg).toBeCloseTo(200 - 2 * (keep + 2), 6);
    expect(view.settings.map((s) => s.name)).toEqual([
      'Temperature',
      'Field Strength',
      'Gravity Gradient',
    ]);
  }, 60_000);

  it('stores grades the same as deposits have them', () => {
    expect(RefineryGradeSchema.options).toEqual([...ORE_GRADES]);
  });
});

describe('readout hints (0060 R5)', () => {
  const landscape = landscapeOf(departmentsGalaxy('hints'));
  const peak = landscape.peaks.find((p) => p.behavior === 'nt-9');
  if (peak === undefined) throw new Error('no NT-9 peak');
  const near: Settings = {
    ...peak.at,
    temperature: peak.at.temperature < STEPS ? peak.at.temperature + 1 : peak.at.temperature - 1,
  };

  it('sharpen with level and never give the answer outright', () => {
    expect(hintsFor(landscape, near, 'nt-9', 1)).toEqual([]);
    expect(hintsFor(landscape, near, 'nt-9', 2)).toHaveLength(1);
    expect(hintsFor(landscape, near, 'nt-9', 2)[0]).toMatch(/NT-9/);
    const three = hintsFor(landscape, near, 'nt-9', 3);
    expect(three).toHaveLength(2);
    expect(three[1]).toMatch(
      /^(Increase|Decrease) (Temperature|Field Strength|Gravity Gradient)\.$|No single step/,
    );
    const four = hintsFor(landscape, near, 'nt-9', 4);
    expect(four).toHaveLength(3);
    expect(four[2]).toMatch(/1 step away|On a/);
    expect(hintsFor(landscape, peak.at, 'nt-9', 4)[2]).toMatch(/^On a /);
    expect(stepsToPeak(landscape, peak.at, 'nt-9')).toBe(0);
  });

  it('point toward a stronger reading when one step would help', () => {
    const three = hintsFor(landscape, near, 'nt-9', 3)[1] ?? '';
    const match = /^(Increase|Decrease) (Temperature|Field Strength|Gravity Gradient)\.$/.exec(
      three,
    );
    if (match === null) return;
    const setting = {
      Temperature: 'temperature',
      'Field Strength': 'fieldStrength',
      'Gravity Gradient': 'gravityGradient',
    }[match[2] as string] as keyof Settings;
    const stepped = { ...near, [setting]: near[setting] + (match[1] === 'Increase' ? 1 : -1) };
    const share = (s: Settings) =>
      refine(landscape, s, 1, 'standard').spectrum.find((l) => l.behavior === 'nt-9')?.share ?? 0;
    expect(share(stepped)).toBeGreaterThan(share(near));
  });

  it('use the better of Mining and Refining’s and Science’s levels', () => {
    const sharp = withLevels(refiner('hints-science'), 4, ['science']);
    const done = finish(must(world, sharp, testBatch(near, 'nt-9'), T0).state);
    const readouts = done.events
      .filter((e) => e.kind === 'task-completed')
      .map((e) => (e.data as { readouts?: { hints?: string[] } }).readouts?.hints);
    expect(readouts.at(-1)).toHaveLength(3);
  });
});

describe('incidents (0060 40h)', () => {
  it('come only with NT-9 or unstable targets and wild settings, lower with level, never above the cap', () => {
    const most = tuning.refining.incidents.value.most;
    expect(incidentChance(1, 0, 'nt-7')).toBe(0);
    expect(incidentChance(1, 0, 'nt-8')).toBe(0);
    expect(incidentChance(1, 0, 'nt-9')).toBeGreaterThan(0);
    expect(incidentChance(1, 0, 'nt-5')).toBeGreaterThan(incidentChance(1, 0, 'nt-9'));
    expect(incidentChance(1, 2, 'nt-9')).toBeGreaterThan(incidentChance(1, 0, 'nt-9'));
    expect(incidentChance(1, 1, 'nt-7')).toBeGreaterThan(0);
    expect(incidentChance(5, 2, 'nt-9')).toBeLessThan(incidentChance(1, 2, 'nt-9'));
    for (const level of [1, 2, 3, 4, 5]) {
      for (const edge of [0, 1, 2, 3]) {
        for (const target of NUTRILLIUM_IDS) {
          expect(incidentChance(level, edge, target)).toBeLessThanOrEqual(most);
        }
      }
    }
  });

  it('lose the batch and at worst hurt one crew member, nothing else', () => {
    const state = refiner('incident');
    const started = must(world, state, testBatch(MIDDLE, 'nt-9'), T0).state;
    const task = started.tasks['a']?.running[0];
    if (task === undefined) throw new Error('no task');
    const kind = rules.tasks.kinds['test-batch'];
    if (kind === undefined) throw new Error('no kind');
    const base = createRng(rootSeed('incident-rng'));
    const flaring: Rng = { ...base, chance: () => true };
    const out = kind.complete(started, 'a', task, { now: task.endsAt, rng: flaring });
    expect(out.readouts['incident']).toMatch(/lost/);
    expect(out.readouts['injuries']).toBe(1);
    expect((out.readouts['spectrum'] as { kg: number }[]).every((l) => l.kg === 0)).toBe(true);
    // Nothing gained, nothing else lost: the stock and the hold are as they were, and the one hurt
    // is out of Mining and Refining until they heal (AR-0167).
    expect(nutrilliumOf(out.state, 'a')).toEqual(nutrilliumOf(started, 'a'));
    expect(out.state.stockpiles).toEqual(started.stockpiles);
    const crew = (s: typeof started) => s.departments['a']?.['mining-and-refining'].crew ?? 0;
    expect(crew(out.state)).toBe(crew(started) - 1);
    expect(out.state.injuries['a']?.list).toEqual([
      expect.objectContaining({ department: 'mining-and-refining', cause: 'refining-accident' }),
    ]);
    expect(refineryOf(out.state, 'a').tests[0]?.incident).toBe(true);
  });
});

describe('analyze results (0060 R5)', () => {
  const analyze = { type: 'start-task', kind: 'analyze-results', params: { target: 'nt-9' } };

  function batches(seed: string, level: number) {
    let state = withLevels(refiner(seed, 1, 60), level, ['science']);
    let now = T0;
    for (const temperature of [2, 4, 6]) {
      const done = finish(
        must(world, state, testBatch({ ...MIDDLE, temperature }, 'nt-7'), now).state,
      );
      state = done.state;
      now = done.end;
    }
    return { state, now };
  }

  it('needs a few test batches first', () => {
    const state = refiner('analyze-none');
    expect(analyzeProblem(state, 'a', 'nt-9')).toMatch(/at least 3 test batches/);
    const refused = send(world, state, analyze, T0);
    expect(refused.ok || refused.rejection.message).toMatch(/at least 3 test batches/);
  });

  it('marks out a window on each setting that holds a peak, narrower at higher Science levels', () => {
    for (const [level, width] of [
      [1, 5],
      [3, 3],
    ] as const) {
      const { state, now } = batches(`analyze-${String(level)}`, level);
      const done = finish(must(world, state, analyze, now).state);
      const readouts = done.events
        .filter((e) => e.kind === 'task-completed')
        .map((e) => (e.data as { readouts?: Record<string, unknown> }).readouts)
        .at(-1);
      const window = readouts?.['window'] as Record<keyof Settings, [number, number]>;
      const peaks = landscapeOf(state).peaks.filter((p) => p.behavior === 'nt-9');
      const inside = peaks.some((p) =>
        (Object.keys(window) as (keyof Settings)[]).every(
          (s) => window[s][0] <= p.at[s] && p.at[s] <= window[s][1],
        ),
      );
      expect(inside, `level ${String(level)}`).toBe(true);
      for (const [low, high] of Object.values(window)) {
        expect(high - low + 1).toBe(width);
        expect(low).toBeGreaterThanOrEqual(1);
        expect(high).toBeLessThanOrEqual(STEPS);
      }
    }
  }, 60_000);
});
