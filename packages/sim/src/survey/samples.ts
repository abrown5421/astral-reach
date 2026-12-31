// Core Samples (AR-0139; 0100 S4): the scan puzzle's check on the ground. A Core Sample spends one
// scan point at a plot:
//
// - on a vein's core (within `coreZone` of it, measured in the vein's own length and width): the
//   **exact amount** and the **best plot** for an extractor (E15 reads it with `bestPlotOf`);
// - on the vein but off the core (within `edgeZone`): "vein edge";
// - elsewhere: "off vein".
//
// Veins here are the covered deposits and the hidden deposits the baseline misses (hidden seams,
// small rare deposits); a hidden one sampled on its core joins the Commander's knowledge. Every
// deposit source has its own core plot, so each core can be sampled (S4: the budget suffices).

import { z } from 'zod';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Body } from '../space/index.js';
import { toGameDuration, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { onBoard, scanBoard, type Plot, type ScanBoard, type ScanSource } from './board.js';
import { groupThousands } from './estimates.js';
import type { SurveyedSystem } from './generation.js';
import { sizeShare, surveyTarget } from './levels.js';
import type { LocationProvider } from './location.js';
import type { CoreSample, SampleResult } from './scan-schema.js';
import { boardKey, scanBudget } from './scans.js';

export const CORE_SAMPLE = 'core-sample';

/** The sources a Core Sample can strike: deposits, covered or hidden. */
export const isDepositSource = (s: ScanSource): boolean =>
  s.kind === 'vein' || s.kind === 'hidden-seam' || s.kind === 'trace-deposit';

/** How far a plot is from a source's core, in the source's own length and width (0 at the core). */
export function veinDistance(source: ScanSource, plot: Plot): number {
  const dx = plot.x - source.core.x;
  const dy = plot.y - source.core.y;
  const along = dx * Math.cos(source.angle) + dy * Math.sin(source.angle);
  const across = -dx * Math.sin(source.angle) + dy * Math.cos(source.angle);
  return Math.sqrt((along / source.length) ** 2 + (across / source.width) ** 2);
}

/** What a Core Sample at a plot strikes: the nearest deposit source and how close to its core. */
export function sampleAt(
  board: ScanBoard,
  plot: Plot,
): { readonly result: SampleResult; readonly source: ScanSource | null } {
  const zones = tuning.surveying.coreSample.value;
  let nearest: ScanSource | null = null;
  let distance = Infinity;
  for (const s of board.sources.filter(isDepositSource)) {
    const d = veinDistance(s, plot);
    if (d < distance) {
      nearest = s;
      distance = d;
    }
  }
  if (nearest === null || distance > zones.edgeZone) return { result: 'off-vein', source: null };
  if (distance > zones.coreZone) return { result: 'vein-edge', source: nearest };
  return { result: 'core', source: nearest };
}

/** The Core Samples a Commander has taken on a body. */
export function samplesOf(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyId: string,
): readonly CoreSample[] {
  return state.scans[commanderId]?.[boardKey(systemId, bodyId)]?.samples ?? [];
}

function withSample(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyId: string,
  sample: CoreSample,
): GalaxyState {
  const mine = state.scans[commanderId] ?? {};
  const key = boardKey(systemId, bodyId);
  const before = mine[key] ?? { scans: [], samples: [] };
  const board = { ...before, samples: [...before.samples, sample] };
  return { ...state, scans: { ...state.scans, [commanderId]: { ...mine, [key]: board } } };
}

/** A deposit the Commander has struck on its core: its exact amount and best plot. */
export interface StruckDeposit {
  /** The deposit's ID (`d3`) or the hidden source's (`hidden-1`). */
  readonly id: string;
  readonly kind: 'vein' | 'hidden-seam' | 'trace-deposit';
  readonly material: string;
  /** Kilograms, exactly (to the kilogram). */
  readonly amount: number;
  readonly regionId: string;
  /** Where an extractor yields most (E15). */
  readonly bestPlot: Plot;
}

/** The deposits a Commander has struck on their cores on a body, in the order struck. */
export function struckDeposits(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  board: ScanBoard | undefined = scanBoard(state, system, body),
): StruckDeposit[] {
  if (board === undefined) return [];
  const out: StruckDeposit[] = [];
  for (const sample of samplesOf(state, commanderId, system.system.id, body.id)) {
    if (sample.result !== 'core' || out.some((d) => d.id === sample.sourceId)) continue;
    const source = board.sources.find((s) => s.id === sample.sourceId);
    if (source === undefined || source.material === null || source.amount === null) continue;
    out.push({
      id: source.id,
      kind: source.kind as StruckDeposit['kind'],
      material: source.material,
      amount: Math.round(source.amount),
      regionId: source.regionId,
      bestPlot: source.core,
    });
  }
  return out;
}

/** The best plot for an extractor on a deposit, once its core is struck (the E15 hook). */
export function bestPlotOf(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  depositId: string,
): Plot | null {
  return (
    struckDeposits(state, commanderId, system, body).find((d) => d.id === depositId)?.bestPlot ??
    null
  );
}

/** A Core Sample's real time: the low end for the smallest bodies, the high end for the largest. */
export function sampleTime(radius: number): number {
  const [low, high] = tuning.surveying.coreSample.value.minutes;
  return Math.round((low + (high - low) * sizeShare(radius)) * 60_000);
}

const CoreSampleParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  /** The body's system: the one the vessel is in (the default). */
  systemId: z.string().min(1).optional(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

const where = (plot: Plot) => `(${String(plot.x)}, ${String(plot.y)})`;

/** What a Core Sample calls out to. */
export interface SampleHooks {
  /** A hit on a deposit's core: Signature Profiles and the Survey Chart (AR-0140). */
  readonly struck: (
    state: GalaxyState,
    commanderId: string,
    hit: {
      readonly system: SurveyedSystem;
      readonly body: Body;
      readonly source: ScanSource;
      readonly now: number;
    },
  ) => GalaxyState;
}

export const NO_SAMPLE_HOOKS: SampleHooks = Object.freeze({
  struck: (state: GalaxyState) => state,
});

/** The `core-sample` task kind: drills one plot and Science reads the core (0100 S4). */
export function coreSampleKind(
  location: LocationProvider,
  hooks: SampleHooks = NO_SAMPLE_HOOKS,
): TaskKind {
  return taskKind({
    id: CORE_SAMPLE,
    name: 'Core Sample',
    lead: 'science',
    params: CoreSampleParamsSchema,
    baseDuration: (params, state, commanderId): GameDuration => {
      const found = surveyTarget(state, commanderId, params, location);
      return toGameDuration(sampleTime(typeof found === 'string' ? 1 : found.body.radius));
    },
    check: (state, commanderId, params) => {
      const found = surveyTarget(state, commanderId, params, location);
      if (typeof found === 'string') return found;
      const { system, body } = found;
      const designation = system.designations.bodies.get(body.id) ?? body.id;
      const board = scanBoard(state, system, body);
      if (board === undefined) return `${designation} has no surface to sample.`;
      if (!onBoard(board, params)) {
        return `Plots run from 0 to ${String(board.columns - 1)} across and 0 to ${String(board.rows - 1)} down.`;
      }
      const { budget, remaining } = scanBudget(state, commanderId, system, body, board, location);
      if (budget === 0) return `A detailed or ground survey of ${designation} grants scan points.`;
      if (remaining === 0) return `No scan points left on ${designation}.`;
      // Where the vessel is comes last: the body's own facts first (AR-0148).
      const reach = location.reachProblem(state, commanderId, system.system.id, body.id);
      if (reach !== undefined) return reach;
      return undefined;
    },
    complete: (state, commanderId, task, { now }) => {
      const found = surveyTarget(state, commanderId, task.params, location);
      const board =
        typeof found === 'string' ? undefined : scanBoard(state, found.system, found.body);
      if (typeof found === 'string' || board === undefined) {
        return { state, readouts: { problem: typeof found === 'string' ? found : 'No board.' } };
      }
      const { system, body } = found;
      const systemId = system.system.id;
      const plot = { x: task.params.x, y: task.params.y };
      const { result, source } = sampleAt(board, plot);
      const sampled = withSample(state, commanderId, systemId, body.id, {
        x: plot.x,
        y: plot.y,
        result,
        sourceId: result === 'core' ? (source?.id ?? null) : null,
        at: now,
      });
      const struck = result === 'core' && source !== null ? source : null;
      const next =
        struck === null
          ? sampled
          : hooks.struck(sampled, commanderId, { system, body, source: struck, now });
      const line =
        struck !== null
          ? `Core Sample at ${where(plot)}: the core of a ${struck.material ?? 'mineral'} ${
              struck.kind === 'vein' ? 'vein' : 'deposit the survey missed'
            }, exactly ${groupThousands(Math.round(struck.amount ?? 0))} kg. The best plot for an extractor.`
          : result === 'vein-edge'
            ? `Core Sample at ${where(plot)}: vein edge.`
            : `Core Sample at ${where(plot)}: off vein.`;
      return {
        state: next,
        readouts: {
          systemId,
          bodyId: body.id,
          designation: system.designations.bodies.get(body.id) ?? body.id,
          x: plot.x,
          y: plot.y,
          result,
          ...(struck === null
            ? {}
            : {
                depositId: struck.id,
                material: struck.material,
                amount: Math.round(struck.amount ?? 0),
                bestPlot: struck.core,
              }),
          line,
          remaining: scanBudget(next, commanderId, system, body, board, location).remaining,
        },
      };
    },
  });
}
