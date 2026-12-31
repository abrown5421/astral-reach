// The scan-point puzzle (AR-0138; 0078 98a, 0100 S4): readings fall off with distance and carry
// seeded noise, budgets are enforced, and skipping the puzzle leaves the baseline survey as it is.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  standInWorld,
  T0,
} from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { bandOf, bandSignal, budgetPerSurvey, regionAt, scanBoard, sourceSignal } from './board.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { recordSurvey } from './knowledge.js';
import { surveyLevelKinds } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import { placeScanKind, scanBudget, scanNoise, scanReading, scansOf } from './scans.js';
import { knowledgePart } from './view.js';

const galaxy = () => departmentsGalaxy('scans', ['a']);
const world = () =>
  standInWorld([...surveyLevelKinds(STAND_IN_LOCATION), placeScanKind(STAND_IN_LOCATION)]);

function arrival(state: GalaxyState): SurveyedSystem {
  return surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
}

/** A body in the arrival system with a board and region deposits. */
function scannable(state: GalaxyState) {
  const system = arrival(state);
  for (const body of system.bodies) {
    const board = scanBoard(state, system, body);
    if (board !== undefined && board.veins.length > 0) return { system, body, board };
  }
  throw new Error('no scannable body in the arrival system');
}

/** Systems near the first starting region, for checks over many bodies. */
function manyBodies(state: GalaxyState, systems: number) {
  const g = galaxyOf(state);
  const center = g.shape.startCenters[0] as { x: number; y: number };
  return g.field
    .systemsWithin(center, 300)
    .slice(0, systems)
    .flatMap((s) => {
      const system = surveyedSystem(g, s.id);
      return system === undefined ? [] : system.bodies.map((body) => ({ system, body }));
    });
}

describe('the scan board', () => {
  it('maps every plot to a region and lays the covered veins in their regions', () => {
    const state = galaxy();
    let boards = 0;
    let hidden = 0;
    for (const { system, body } of manyBodies(state, 30)) {
      const board = scanBoard(state, system, body);
      if (board === undefined) continue;
      boards += 1;
      expect(scanBoard(state, system, body)).toEqual(board);
      const regionIds = system.bodyDetail(body.id)?.regions.regions.map((r) => r.id) ?? [];
      expect(board.regions).toHaveLength(board.columns * board.rows);
      expect(new Set(board.regions)).toEqual(new Set(regionIds));
      // The covered veins are the largest region deposits, each cored inside its region.
      const regionDeposits = (system.bodyDetail(body.id)?.deposits ?? [])
        .filter((d) => d.place.kind === 'region')
        .sort((a, b) => b.amount - a.amount);
      expect(board.veins.map((v) => v.id)).toEqual(
        regionDeposits.slice(0, tuning.surveying.scanBoard.value.coveredVeins).map((d) => d.id),
      );
      for (const vein of board.veins) {
        expect(regionAt(board, vein.core)).toBe(vein.regionId);
        expect(vein.band).toBe(bandOf(vein.deposit?.material ?? ''));
      }
      // Hidden sources the baseline misses aren't deposits.
      for (const s of board.sources.filter((s) => s.kind !== 'vein' && s.kind !== 'life')) {
        hidden += 1;
        expect(s.deposit).toBeNull();
        expect(['metals', 'exotic']).toContain(s.band);
      }
      // The budget always suffices: a scan and a Core Sample per covered vein (0100 S4).
      expect(budgetPerSurvey(board.veins.length)).toBeGreaterThanOrEqual(2 * board.veins.length);
    }
    expect(boards).toBeGreaterThan(20);
    expect(hidden).toBeGreaterThan(0);
  }, 60_000);

  it('gives no board to a body without regions', () => {
    const state = galaxy();
    const system = arrival(state);
    const giant = system.bodies.find((b) => system.detail.physics.get(b.id)?.surface === false);
    if (giant !== undefined) expect(scanBoard(state, system, giant)).toBeUndefined();
  }, 30_000);
});

describe('readings (0078 98a)', () => {
  it('fall off with distance from a source', () => {
    const state = galaxy();
    const { board } = scannable(state);
    const vein = board.veins[0];
    if (vein === undefined) throw new Error('no vein');
    expect(sourceSignal(vein, vein.core)).toBeCloseTo(vein.strength);
    let last = Infinity;
    for (let step = 0; step <= 6; step += 1) {
      const plot = {
        x: vein.core.x + step * Math.cos(vein.angle),
        y: vein.core.y + step * Math.sin(vein.angle),
      };
      const signal = sourceSignal(vein, plot);
      expect(signal).toBeLessThanOrEqual(last);
      last = signal;
    }
    // Across the vein it fades faster than along it.
    const across = { x: vein.core.x - Math.sin(vein.angle), y: vein.core.y + Math.cos(vein.angle) };
    const along = { x: vein.core.x + Math.cos(vein.angle), y: vein.core.y + Math.sin(vein.angle) };
    if (vein.width < vein.length) {
      expect(sourceSignal(vein, across)).toBeLessThan(sourceSignal(vein, along));
    }
  }, 30_000);

  it('carry noise seeded per scan, centred on the signal, that Telemetry’s level lowers', () => {
    const state = galaxy();
    const { system, body, board } = scannable(state);
    const vein = board.veins[0];
    if (vein === undefined) throw new Error('no vein');
    const at = { ...vein.core, band: vein.band };
    const read = (s: GalaxyState, n: number) =>
      scanReading(s, 'a', system, body, board, { ...at, n });
    expect(read(state, 3)).toBe(read(state, 3));
    const readings = Array.from({ length: 400 }, (_, n) => read(state, n));
    expect(new Set(readings).size).toBeGreaterThan(100);
    const mean = readings.reduce((a, b) => a + b, 0) / readings.length;
    const signal = bandSignal(board, vein.band, vein.core);
    expect(Math.abs(mean - signal)).toBeLessThan(2);
    const spread = Math.sqrt(readings.reduce((a, b) => a + (b - mean) ** 2, 0) / readings.length);
    expect(spread).toBeGreaterThan(tuning.surveying.scanNoise.value.base * 0.8);
    expect(spread).toBeLessThan(tuning.surveying.scanNoise.value.base * 1.2);

    const departments = state.departments['a'];
    if (departments === undefined) throw new Error('no departments');
    const skilled: GalaxyState = {
      ...state,
      departments: {
        ...state.departments,
        a: { ...departments, telemetry: { ...departments.telemetry, level: 4 } },
      },
    };
    expect(scanNoise(skilled, 'a', vein.band, body)).toBeLessThan(
      scanNoise(state, 'a', vein.band, body),
    );
  }, 30_000);
});

describe('the scan budget', () => {
  it('opens with a detailed survey, grows with a ground survey, and is enforced', () => {
    const w = world();
    let state = galaxy();
    const { system, body, board } = scannable(state);
    const scan = (x: number) => ({
      type: 'start-task',
      kind: 'place-scan',
      params: { bodyId: body.id, x, y: 0, band: 'metals' },
    });
    // No survey yet: no points.
    const early = send(w, state, scan(0), T0);
    expect(early.ok).toBe(false);
    expect(scanBudget(state, 'a', system, body, board, STAND_IN_LOCATION).budget).toBe(0);

    // A running detailed survey grants a budget.
    state = must(
      w,
      state,
      { type: 'start-task', kind: 'detailed-survey', params: { bodyId: body.id } },
      T0,
    ).state;
    const perSurvey = budgetPerSurvey(board.veins.length);
    expect(scanBudget(state, 'a', system, body, board, STAND_IN_LOCATION)).toEqual({
      budget: perSurvey,
      spent: 0,
      remaining: perSurvey,
    });
    // Scans run one after another (Telemetry's queue is short); each is stored with its reading.
    const readings: number[] = [];
    let now = T0;
    for (let i = 0; i < perSurvey - 1; i += 1) {
      state = must(w, state, scan(i % board.columns), now).state;
      now += 2 * MS_PER_HOUR;
      const step = advance(w, state, now);
      state = step.state;
      for (const e of step.events) {
        const data = e.data as { kind?: string; readouts?: { reading: number } };
        if (e.kind === 'task-completed' && data.kind === 'place-scan') {
          readings.push(data.readouts?.reading ?? -1);
        }
      }
    }
    // The last point: a scan running counts against the budget, so another is refused.
    state = must(w, state, scan(0), now).state;
    const over = send(w, state, scan(1), now);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.rejection.message).toMatch(/No scan points left/);

    const done = advance(w, state, now + 2 * MS_PER_HOUR);
    for (const e of done.events) {
      const data = e.data as { kind?: string; readouts?: { reading: number } };
      if (e.kind === 'task-completed' && data.kind === 'place-scan') {
        readings.push(data.readouts?.reading ?? -1);
      }
    }
    const stored = scansOf(done.state, 'a', system.system.id, body.id);
    expect(stored).toHaveLength(perSurvey);
    expect(stored.map((s) => s.n)).toEqual([...Array(perSurvey).keys()]);
    expect(readings).toEqual(stored.map((s) => s.reading));
    expect(scanBudget(done.state, 'a', system, body, board, STAND_IN_LOCATION).remaining).toBe(0);

    // A ground survey (if the body has somewhere to land) grants another budget.
    if (system.detail.physics.get(body.id)?.surface === true) {
      const grounded = recordSurvey(done.state, 'a', system.system.id, body.id, 3, 1);
      expect(scanBudget(grounded, 'a', system, body, board, STAND_IN_LOCATION).remaining).toBe(
        perSurvey,
      );
    }
  }, 30_000);

  it('refuses plots off the board', () => {
    const w = world();
    const state = galaxy();
    const { body, board } = scannable(state);
    const surveyed = recordSurvey(state, 'a', arrival(state).system.id, body.id, 2, 1);
    const off = send(
      w,
      surveyed,
      {
        type: 'start-task',
        kind: 'place-scan',
        params: { bodyId: body.id, x: board.columns, y: 0, band: 'metals' },
      },
      T0,
    );
    expect(off.ok).toBe(false);
    if (!off.ok) expect(off.rejection.message).toMatch(/Plots run from 0/);
  }, 30_000);
});

describe('the baseline (0078 98a)', () => {
  it('is the same whether or not the puzzle is played', () => {
    const w = world();
    const state = galaxy();
    const { system, body } = scannable(state);
    const surveyed = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    let scanned = surveyed;
    for (const band of ['metals', 'volatiles', 'exotic'] as const) {
      scanned = must(
        w,
        scanned,
        { type: 'start-task', kind: 'place-scan', params: { bodyId: body.id, x: 1, y: 1, band } },
        T0,
      ).state;
    }
    scanned = advance(w, scanned, T0 + 10 * MS_PER_HOUR).state;
    expect(scansOf(scanned, 'a', system.system.id, body.id)).toHaveLength(3);
    const detailed = (s: GalaxyState) =>
      knowledgePart(s, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find((b) => b.id === body.id)
        ?.detailed;
    expect(detailed(scanned)).toEqual(detailed(surveyed));
  }, 30_000);
});

describe('the scan view', () => {
  it('shows the grid, points and readings, never the hidden sources', () => {
    const w = world();
    const state = galaxy();
    const { system, body, board } = scannable(state);
    const view = (s: GalaxyState) =>
      knowledgePart(s, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find((b) => b.id === body.id)
        ?.scan;
    expect(view(state)).toBeNull();
    // While the detailed survey runs, the grid shows but the regions aren't mapped yet.
    const running = must(
      w,
      state,
      { type: 'start-task', kind: 'detailed-survey', params: { bodyId: body.id } },
      T0,
    ).state;
    expect(view(running)).toMatchObject({
      columns: board.columns,
      rows: board.rows,
      regions: null,
      budget: budgetPerSurvey(board.veins.length),
      scans: [],
    });
    const surveyed = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    expect(view(surveyed)?.regions).toEqual(board.regions);
    expect(JSON.stringify(view(surveyed))).not.toMatch(/core|strength|hidden|vein/);
  }, 30_000);
});
