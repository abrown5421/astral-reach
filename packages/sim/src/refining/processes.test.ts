// Processes and production (AR-0159; 0060 40a, R2, R3, R7, 40b, 40e).
import { describe, expect, it } from 'vitest';
import { artifactsOf, copyArtifact, ARTIFACT_REGISTRY } from '../artifacts/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { cargoAmount, gradedOre, loadCargo } from '../materials/index.js';
import { nutrilliumOf, stockAt } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { landscapeOf } from './galaxy-landscape.js';
import { refine, type Settings } from './landscape.js';
import {
  batchLimit,
  processById,
  processesOf,
  runOutput,
  runTime,
  standardProtocolId,
  standardYield,
  teachProcess,
} from './processes.js';
import { refineryPart } from './refinery-view.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

function refiner(seed: string, ore = 400, ids = ['a']): GalaxyState {
  let state = departmentsGalaxy(seed, ids);
  for (const id of ids) state = loadCargo(state, id, gradedOre('standard'), ore).state;
  return state;
}

function finish(state: GalaxyState) {
  const running = state.tasks['a']?.running ?? [];
  const end = Math.max(...running.map((t) => t.endsAt));
  return { ...advance(world, state, end), end };
}

const testBatch = (settings: Settings, target = 'nt-9') => ({
  type: 'start-task',
  kind: 'test-batch',
  params: { settings, ore: 2, grade: 'standard', target },
});
const run = (process: string, ore: number, repeat = false) => ({
  type: 'start-task',
  kind: 'run-process',
  params: { process, ore, grade: 'standard', repeat },
});

/** The settings of a peak of a behavior, not a fast one (fast variants take more ore). */
function peakOf(state: GalaxyState, behavior: string): Settings {
  const peak = landscapeOf(state).peaks.find(
    (p) => p.behavior === behavior && p.variant !== 'fast',
  );
  if (peak === undefined) throw new Error(`no ${behavior} peak`);
  return peak.at;
}

/** Test-batches some settings, then saves them as a Process. */
function saved(state: GalaxyState, settings: Settings, behavior: string, now = T0) {
  const tested = finish(must(world, state, testBatch(settings, behavior), now).state);
  const done = must(world, tested.state, { type: 'save-process', settings, behavior }, tested.end);
  return { state: done.state, now: tested.end, events: done.events };
}

describe('the A.R.I. Standard Protocols (0060 R3)', () => {
  it('come with every vessel: decent for NT-7 and NT-8, about 3× a good Process for NT-9', () => {
    const state = refiner('standard');
    expect(processesOf(state, 'a').map((p) => p.id)).toEqual([
      'standard-nt-7',
      'standard-nt-8',
      'standard-nt-9',
    ]);
    expect(artifactsOf(state, 'a')).toEqual([]);
    const perKg = (b: 'nt-7' | 'nt-8' | 'nt-9') => 1 / standardYield(b, 1, 'standard');
    expect(perKg('nt-7')).toBeGreaterThan(5);
    expect(perKg('nt-7')).toBeLessThan(7);
    expect(perKg('nt-8')).toBeGreaterThan(10);
    expect(perKg('nt-8')).toBeLessThan(14);
    expect(perKg('nt-9')).toBeCloseTo(3 * 40, 6);
    // The same ratio as the stranding protocol on residual ore (3× standard).
    const crude = tuning.residualOre.crude.value;
    expect(1 / standardYield('nt-9', 1, 'residual')).toBeCloseTo(
      crude.orePerJump / crude.jumpNt9,
      6,
    );
  });

  it('always work: a run turns ore into its behavior and nothing else', () => {
    const state = refiner('standard-run');
    const done = finish(must(world, state, run(standardProtocolId('nt-9'), 40), T0).state);
    expect(cargoAmount(done.state, 'a', gradedOre('standard'))).toBeCloseTo(360, 6);
    const stock = stockAt(nutrilliumOf(done.state, 'a'), done.end);
    const before = stockAt(nutrilliumOf(state, 'a'), T0);
    expect((stock['nt-9'] ?? 0) - (before['nt-9'] ?? 0)).toBeCloseTo(40 / 120, 3);
    for (const id of ['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-5', 'nt-6', 'nt-7', 'nt-8'] as const) {
      expect(stock[id] ?? 0, id).toBeCloseTo(before[id] ?? 0, 6);
    }
  });

  it('are slow for NT-9: a few hours a run (40e)', () => {
    const state = refiner('standard-time');
    const hours = (b: 'nt-7' | 'nt-9') => {
      const process = processById(state, 'a', standardProtocolId(b));
      if (process === undefined) throw new Error('no protocol');
      return toRealMs(runTime(state, process)) / 3_600_000;
    };
    expect(hours('nt-9')).toBeGreaterThan(3);
    expect(hours('nt-9')).toBeGreaterThan(2 * hours('nt-7'));
  });
});

describe('saving a Process (0060 40a)', () => {
  it('needs a test batch at those settings and names it with its variant', () => {
    const state = refiner('save');
    const at = peakOf(state, 'nt-9');
    const refused = send(
      world,
      state,
      { type: 'save-process', settings: at, behavior: 'nt-9' },
      T0,
    );
    expect(refused.ok || refused.rejection.message).toBe(
      'Run a test batch at these settings first.',
    );
    const done = saved(state, at, 'nt-9');
    const processes = processesOf(done.state, 'a').filter((p) => !p.standard);
    expect(processes).toHaveLength(1);
    const peak = landscapeOf(state).peaks.find(
      (p) => p.behavior === 'nt-9' && p.variant !== 'fast',
    );
    expect(processes[0]?.variant).toBe(peak?.variant);
    expect(processes[0]?.name).toMatch(/^(High-Yield|Clean|Dirty) NT-9 \(.+\) Process$/);
    expect(done.events.map((e) => e.kind)).toContain('process-saved');
    const again = send(
      world,
      done.state,
      { type: 'save-process', settings: at, behavior: 'nt-9' },
      done.now,
    );
    expect(again.ok || again.rejection.message).toMatch(/already have/);
  });

  it('is "Rough" off that behavior’s peaks', () => {
    const state = refiner('save-rough');
    const edge: Settings = { temperature: 1, fieldStrength: 1, gravityGradient: 1 };
    const done = saved(state, edge, 'nt-8');
    const process = processesOf(done.state, 'a').find((p) => !p.standard);
    if (refine(landscapeOf(state), edge, 1, 'standard').peak?.behavior !== 'nt-8') {
      expect(process?.name).toMatch(/^Rough NT-8/);
      expect(process?.variant).toBeNull();
    }
  });
});

describe('running a Process (0060 40b, 40e)', () => {
  it('runs reliably: the same ore always makes the same output, through the landscape', () => {
    const state = refiner('run');
    const at = peakOf(state, 'nt-9');
    const { state: withProcess, now } = saved(state, at, 'nt-9');
    const process = processesOf(withProcess, 'a').find((p) => !p.standard);
    if (process === undefined) throw new Error('no process');
    const expected = refine(landscapeOf(state), at, 40, 'standard');
    expect(runOutput(withProcess, process, 40, 'standard')).toEqual(
      expected.spectrum.filter((l) => l.kg > 0).map((l) => ({ behavior: l.behavior, kg: l.kg })),
    );
    // About 1 kg of NT-9 per 40 kg of standard ore at a good peak (40b).
    const nt9 = expected.spectrum.find((l) => l.behavior === 'nt-9')?.kg ?? 0;
    expect(40 / nt9).toBeGreaterThan(25);
    expect(40 / nt9).toBeLessThan(60);
    // A good Process beats the Standard Protocol by about 3× on NT-9.
    expect(nt9 / standardYield('nt-9', 40, 'standard')).toBeGreaterThan(2);
    const done = finish(must(world, withProcess, run(process.id, 40), now).state);
    expect(cargoAmount(done.state, 'a', gradedOre('standard'))).toBeCloseTo(400 - 2 - 40, 6);
  });

  it('takes bigger batches at higher levels', () => {
    expect(batchLimit(1)).toBe(tuning.refining.production.value.batch);
    expect(batchLimit(3)).toBeGreaterThan(batchLimit(1));
    const state = refiner('run-limit');
    const refused = send(world, state, run(standardProtocolId('nt-7'), batchLimit(1) + 1), T0);
    expect(refused.ok || refused.rejection.message).toMatch(/at most 40 kg/);
    const unknown = send(world, state, run('artifact-999', 10), T0);
    expect(unknown.ok || unknown.rejection.message).toBe('No such Process.');
  });

  it('keeps running on a standing order until the ore runs short', () => {
    const state = refiner('standing', 100);
    let current = must(world, state, run(standardProtocolId('nt-7'), 40, true), T0).state;
    let now = T0;
    for (let i = 0; i < 4; i += 1) {
      const running = current.tasks['a']?.running ?? [];
      if (running.length === 0) break;
      const done = finish(current);
      current = done.state;
      now = done.end;
    }
    // Two full runs fit in 100 kg; the third is skipped for want of ore and the order ends.
    expect(cargoAmount(current, 'a', gradedOre('standard'))).toBeCloseTo(20, 6);
    expect(current.tasks['a']?.running ?? []).toEqual([]);
    expect(current.tasks['a']?.queued ?? []).toEqual([]);
    const made = stockAt(nutrilliumOf(current, 'a'), now)['nt-7'] ?? 0;
    const before = stockAt(nutrilliumOf(state, 'a'), T0)['nt-7'] ?? 0;
    expect(made - before).toBeCloseTo(2 * standardYield('nt-7', 40, 'standard'), 3);
  }, 60_000);
});

describe('Processes are knowledge (0060 R2, R7)', () => {
  it('copy to another Commander and run the same for them', () => {
    const state = refiner('share', 400, ['a', 'b']);
    const at = peakOf(state, 'nt-8');
    const { state: withProcess } = saved(state, at, 'nt-8');
    const original = artifactsOf(withProcess, 'a').find((a) => a.kind === 'process');
    if (original === undefined) throw new Error('no process');
    const copied = copyArtifact(withProcess, ARTIFACT_REGISTRY, original.id, 'b', T0 + 1);
    const theirs = processById(copied.state, 'b', copied.artifact.id);
    expect(theirs?.settings).toEqual(at);
    expect(processById(copied.state, 'a', original.id)).toBeDefined();
  });

  it('can be taught by those who know them (the Enclave hook, E27, E28)', () => {
    const state = refiner('teach');
    const at = peakOf(state, 'nt-9');
    const taught = teachProcess(state, 'a', at, 'nt-9', T0);
    expect(taught.artifact.source).toEqual({ type: 'made', activity: 'taught' });
    expect(processesOf(taught.state, 'a').some((p) => p.id === taught.artifact.id)).toBe(true);
  });

  it('show on the refinery board with the most ore a run takes', () => {
    const state = refiner('view');
    const { state: withProcess } = saved(state, peakOf(state, 'nt-7'), 'nt-7');
    const view = refineryPart(withProcess, 'a');
    expect(view.batchLimit).toBe(batchLimit(1));
    expect(view.processes.map((p) => p.standard)).toEqual([true, true, true, false]);
    expect(view.processes[3]?.settings).toEqual(peakOf(state, 'nt-7'));
    expect(view.processes[0]?.settings).toBeNull();
    for (const p of view.processes) expect(p.orePerKg).toBeGreaterThan(0);
  });
});
