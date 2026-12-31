// Core Samples (AR-0139; 0100 S4): hit, edge or miss; a hit reveals the exact amount and best plot;
// and the puzzle is always solvable within its budget.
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
import { budgetPerSurvey, scanBoard, type Plot, type ScanBoard } from './board.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { recordSurvey } from './knowledge.js';
import { surveyLevelKinds } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import {
  bestPlotOf,
  coreSampleKind,
  isDepositSource,
  sampleAt,
  samplesOf,
  struckDeposits,
  veinDistance,
} from './samples.js';
import { placeScanKind, scanBudget } from './scans.js';
import { knowledgePart } from './view.js';

const galaxy = () => departmentsGalaxy('samples', ['a']);
const world = () =>
  standInWorld([
    ...surveyLevelKinds(STAND_IN_LOCATION),
    placeScanKind(STAND_IN_LOCATION),
    coreSampleKind(STAND_IN_LOCATION),
  ]);

function scannable(state: GalaxyState) {
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
  for (const body of system.bodies) {
    const board = scanBoard(state, system, body);
    if (board !== undefined && board.veins.length > 0) return { system, body, board };
  }
  throw new Error('no scannable body in the arrival system');
}

/** A plot on the board that no deposit source reaches. */
function offVein(board: ScanBoard): Plot | undefined {
  for (let y = 0; y < board.rows; y += 1) {
    for (let x = 0; x < board.columns; x += 1) {
      if (sampleAt(board, { x, y }).result === 'off-vein') return { x, y };
    }
  }
  return undefined;
}

describe('what a Core Sample strikes (0100 S4)', () => {
  it('reports core on a vein’s core, vein edge beside it and off vein elsewhere', () => {
    const state = galaxy();
    const { board } = scannable(state);
    const zones = tuning.surveying.coreSample.value;
    for (const vein of board.veins) {
      expect(sampleAt(board, vein.core)).toEqual({ result: 'core', source: vein });
    }
    for (let y = 0; y < board.rows; y += 1) {
      for (let x = 0; x < board.columns; x += 1) {
        const { result, source } = sampleAt(board, { x, y });
        const nearest = Math.min(
          ...board.sources.filter(isDepositSource).map((s) => veinDistance(s, { x, y })),
        );
        if (result === 'core') expect(nearest).toBeLessThanOrEqual(zones.coreZone);
        if (result === 'vein-edge') {
          expect(nearest).toBeGreaterThan(zones.coreZone);
          expect(nearest).toBeLessThanOrEqual(zones.edgeZone);
          expect(source).not.toBeNull();
        }
        if (result === 'off-vein') {
          expect(nearest).toBeGreaterThan(zones.edgeZone);
          expect(source).toBeNull();
        }
      }
    }
  }, 30_000);

  it('is solvable: every deposit has its own core, within the budget, across many bodies', () => {
    const state = galaxy();
    const g = galaxyOf(state);
    const center = g.shape.startCenters[0] as { x: number; y: number };
    let boards = 0;
    const problems: string[] = [];
    for (const star of g.field.systemsWithin(center, 300).slice(0, 60)) {
      const system = surveyedSystem(g, star.id);
      if (system === undefined) continue;
      for (const body of system.bodies) {
        const board = scanBoard(state, system, body);
        if (board === undefined) continue;
        boards += 1;
        const deposits = board.sources.filter(isDepositSource);
        const cores = new Set(deposits.map((s) => `${String(s.core.x)},${String(s.core.y)}`));
        if (cores.size !== deposits.length) problems.push(`${star.id}/${body.id}: shared cores`);
        // A well-placed set: one scan and one Core Sample on each covered vein's core.
        if (budgetPerSurvey(board.veins.length) < 2 * board.veins.length) {
          problems.push(`${star.id}/${body.id}: budget too small`);
        }
        for (const s of deposits) {
          if (sampleAt(board, s.core).source?.id !== s.id) {
            problems.push(`${star.id}/${body.id}: ${s.id} can't be struck on its core`);
          }
          if (s.material === null || s.amount === null || s.amount <= 0) {
            problems.push(`${star.id}/${body.id}: ${s.id} has no material or amount`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
    expect(boards).toBeGreaterThan(40);
  }, 60_000);
});

describe('Core Samples as tasks', () => {
  it('spend a scan point and report hit, edge or miss; a hit gives the exact amount and best plot', () => {
    const w = world();
    const state = galaxy();
    const { system, body, board } = scannable(state);
    let next = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    const budget = scanBudget(next, 'a', system, body, board, STAND_IN_LOCATION);
    const vein = board.veins[0];
    if (vein === undefined || vein.deposit === null) throw new Error('no vein');
    const miss = offVein(board);
    const plots = [vein.core, ...(miss === undefined ? [] : [miss])];
    let now = T0;
    const readouts: Record<string, unknown>[] = [];
    for (const plot of plots) {
      next = must(
        w,
        next,
        { type: 'start-task', kind: 'core-sample', params: { bodyId: body.id, ...plot } },
        now,
      ).state;
      now += 2 * MS_PER_HOUR;
      const step = advance(w, next, now);
      next = step.state;
      for (const e of step.events) {
        const data = e.data as { kind?: string; readouts?: Record<string, unknown> };
        if (e.kind === 'task-completed' && data.kind === 'core-sample') {
          readouts.push(data.readouts ?? {});
        }
      }
    }
    expect(readouts[0]).toMatchObject({
      result: 'core',
      depositId: vein.id,
      material: vein.deposit.material,
      amount: Math.round(vein.deposit.amount),
      bestPlot: vein.core,
    });
    if (miss !== undefined) expect(readouts[1]).toMatchObject({ result: 'off-vein' });
    expect(samplesOf(next, 'a', system.system.id, body.id)).toHaveLength(plots.length);
    expect(scanBudget(next, 'a', system, body, board, STAND_IN_LOCATION).remaining).toBe(
      budget.remaining - plots.length,
    );
    expect(bestPlotOf(next, 'a', system, body, vein.id)).toEqual(vein.core);

    // The view: the struck deposit's estimate is now exact, with its best plot on the board.
    const known = knowledgePart(next, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find(
      (b) => b.id === body.id,
    );
    const deposit = known?.detailed?.deposits.find((d) => d.id === vein.id);
    expect(deposit?.estimate).toMatchObject({
      low: Math.round(vein.deposit.amount),
      high: Math.round(vein.deposit.amount),
    });
    expect(deposit?.estimate.text).toMatch(/^exactly /);
    expect(known?.scan?.struck).toEqual([
      expect.objectContaining({
        id: vein.id,
        amount: Math.round(vein.deposit.amount),
        bestPlot: vein.core,
      }),
    ]);
  }, 30_000);

  it('add hidden deposits struck on their cores to the Commander’s knowledge', () => {
    const state = galaxy();
    const g = galaxyOf(state);
    const center = g.shape.startCenters[0] as { x: number; y: number };
    // Find a body with a hidden deposit and strike it directly.
    for (const star of g.field.systemsWithin(center, 300).slice(0, 60)) {
      const system = surveyedSystem(g, star.id);
      if (system === undefined) continue;
      for (const body of system.bodies) {
        const board = scanBoard(state, system, body);
        const hidden = board?.sources.find(
          (s) => s.kind === 'hidden-seam' || s.kind === 'trace-deposit',
        );
        if (board === undefined || hidden === undefined) continue;
        const struck = {
          ...state,
          scans: {
            a: {
              [`${star.id}/${body.id}`]: {
                scans: [],
                samples: [
                  {
                    x: hidden.core.x,
                    y: hidden.core.y,
                    result: 'core' as const,
                    sourceId: hidden.id,
                    at: T0,
                  },
                ],
              },
            },
          },
        };
        expect(struckDeposits(struck, 'a', system, body)).toEqual([
          expect.objectContaining({ id: hidden.id, kind: hidden.kind, amount: hidden.amount }),
        ]);
        expect(struckDeposits(state, 'a', system, body)).toEqual([]);
        return;
      }
    }
    throw new Error('no hidden deposit near the start');
  }, 60_000);

  it('share the scan budget, and are refused once it is spent', () => {
    const w = world();
    const state = galaxy();
    const { system, body, board } = scannable(state);
    let next = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    const { remaining } = scanBudget(next, 'a', system, body, board, STAND_IN_LOCATION);
    let now = T0;
    for (let i = 0; i < remaining; i += 1) {
      next = must(
        w,
        next,
        { type: 'start-task', kind: 'core-sample', params: { bodyId: body.id, x: i, y: 0 } },
        now,
      ).state;
      now += 2 * MS_PER_HOUR;
      next = advance(w, next, now).state;
    }
    const over = send(
      w,
      next,
      {
        type: 'start-task',
        kind: 'place-scan',
        params: { bodyId: body.id, x: 0, y: 1, band: 'metals' },
      },
      now,
    );
    expect(over.ok).toBe(false);
  }, 30_000);
});
