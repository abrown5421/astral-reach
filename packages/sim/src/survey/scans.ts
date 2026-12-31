// The scan-point puzzle (AR-0138; 0078 98a, 0100 S4): during a detailed or ground survey, the
// Commander places scan points on the body's board, each tuned to a band, and reads a signal
// strength that falls off with distance from what lies there, plus noise. Triangulating the
// readings finds each vein's core, size and direction; Core Samples (AR-0139) confirm it.
//
// - **Budget:** each survey level started on the body (detailed, then ground) grants
//   `budgetPerSurvey` points, enough for a scan and a Core Sample on every covered vein (S4: the
//   budget always suffices). Scans running or queued count against it.
// - **Noise** is seeded per scan, so repeating a spot gives a fresh reading to average.
//   Telemetry's level lowers it, and so will Signature Profiles (AR-0140). Telemetry runs scans
//   alone, so they run beside a ground survey (Science and Tactical); during a detailed survey
//   (Science with Telemetry) they wait their turn, and the points keep.
// - **Optional:** nothing about the baseline survey depends on it; estimates stay as they are.
//
// Only the readings are stored; the board's layout is generated and never leaves the API.

import { z } from 'zod';
import { departmentsOf } from '../departments/access.js';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Rng } from '../rng/index.js';
import type { Body } from '../space/index.js';
import { toGameDuration, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  bandSignal,
  budgetPerSurvey,
  onBoard,
  SCAN_BANDS,
  scanBoard,
  type Plot,
  type ScanBand,
  type ScanBoard,
} from './board.js';
import { surveyRng, type SurveyedSystem } from './generation.js';
import { systemView } from './knowledge.js';
import { LEVEL_OF, sizeShare, surveyTarget, type SurveyLevelKind } from './levels.js';
import type { LocationProvider } from './location.js';
import type { Scan, ScanBoardState } from './scan-schema.js';

export const PLACE_SCAN = 'place-scan';

/** A board's key in a Commander's scans. */
export const boardKey = (systemId: string, bodyId: string): string => `${systemId}/${bodyId}`;

/** The scans a Commander has placed on a body. */
export function scansOf(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyId: string,
): readonly Scan[] {
  return state.scans[commanderId]?.[boardKey(systemId, bodyId)]?.scans ?? [];
}

function withScan(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyId: string,
  scan: Scan,
): GalaxyState {
  const mine = state.scans[commanderId] ?? {};
  const key = boardKey(systemId, bodyId);
  const board: ScanBoardState = { scans: [...(mine[key]?.scans ?? []), scan] };
  return { ...state, scans: { ...state.scans, [commanderId]: { ...mine, [key]: board } } };
}

interface BodyParams {
  readonly bodyId?: unknown;
  readonly systemId?: unknown;
}

/** The Commander's tasks of these kinds aimed at the body (running only, or queued too). */
function tasksAt(
  state: GalaxyState,
  commanderId: string,
  kinds: readonly string[],
  systemId: string,
  bodyId: string,
  location: LocationProvider,
  includeQueued: boolean,
) {
  const tasks = state.tasks[commanderId];
  if (tasks === undefined) return [];
  const here = location.locate(state, commanderId).systemId;
  return [...tasks.running, ...(includeQueued ? tasks.queued : [])].filter((t) => {
    if (!kinds.includes(t.kind)) return false;
    const params = (t.params ?? {}) as BodyParams;
    const system = typeof params.systemId === 'string' ? params.systemId : here;
    return params.bodyId === bodyId && system === systemId;
  });
}

/** The survey levels (2 and 3) whose scan points the Commander has on a body: started or reached. */
export function grantedLevels(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  location: LocationProvider,
): (2 | 3)[] {
  const level = systemView(state, commanderId, system, location).bodies.get(body.id)?.level ?? 0;
  const running = tasksAt(
    state,
    commanderId,
    ['detailed-survey', 'ground-survey'],
    system.system.id,
    body.id,
    location,
    false,
  ).map((t) => LEVEL_OF[t.kind as SurveyLevelKind]);
  return ([2, 3] as const).filter((l) => level >= l || running.includes(l));
}

export interface ScanBudget {
  /** Points granted on the body. */
  readonly budget: number;
  /** Points placed, running or queued. */
  readonly spent: number;
  readonly remaining: number;
}

/** A Commander's scan points on a body. */
export function scanBudget(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  board: ScanBoard,
  location: LocationProvider,
): ScanBudget {
  const granted = grantedLevels(state, commanderId, system, body, location).length;
  const budget = granted * budgetPerSurvey(board.veins.length);
  const spent =
    scansOf(state, commanderId, system.system.id, body.id).length +
    tasksAt(state, commanderId, [PLACE_SCAN], system.system.id, body.id, location, true).length;
  return { budget, spent, remaining: Math.max(0, budget - spent) };
}

/** A normal draw (mean 0, spread 1) from two uniform draws (Box–Muller). */
function normal(rng: Rng): number {
  const u = Math.max(rng.nextFloat(), Number.EPSILON);
  const v = rng.nextFloat();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** How much Signature Profiles cut a band's noise on a body (1: not at all). */
export type ProfileNoiseFactor = (
  state: GalaxyState,
  commanderId: string,
  band: ScanBand,
  body: Body,
) => number;

/** No Signature Profiles yet: they arrive with AR-0140. */
export const profileNoiseFactor: ProfileNoiseFactor = () => 1;

/** The spread of a scan's noise: Telemetry's level and Signature Profiles lower it. */
export function scanNoise(
  state: GalaxyState,
  commanderId: string,
  band: ScanBand,
  body: Body,
): number {
  const n = tuning.surveying.scanNoise.value;
  const telemetry = departmentsOf(state, commanderId)?.telemetry.level ?? 1;
  return (
    n.base *
    n.perTelemetryLevel ** (Math.max(telemetry, 1) - 1) *
    profileNoiseFactor(state, commanderId, band, body)
  );
}

/** A scan's reading: the band's signal at the plot plus the scan's own seeded noise. */
export function scanReading(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  board: ScanBoard,
  scan: { readonly n: number; readonly band: ScanBand } & Plot,
): number {
  const rng = surveyRng(
    state,
    'scan-noise',
    `${commanderId}/${system.system.id}/${body.id}/${String(scan.n)}`,
  );
  const noise = normal(rng) * scanNoise(state, commanderId, scan.band, body);
  const value = bandSignal(board, scan.band, scan) + noise;
  return Math.max(0, Math.round(value * 10) / 10);
}

/** A scan point's real time: the low end for the smallest bodies, the high end for the largest. */
export function scanTime(radius: number): number {
  const [low, high] = tuning.surveying.scanMinutes.value;
  return Math.round((low + (high - low) * sizeShare(radius)) * 60_000);
}

const PlaceScanParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  /** The body's system: the one the vessel is in (the default). */
  systemId: z.string().min(1).optional(),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  band: z.enum(SCAN_BANDS),
});

/** The `place-scan` task kind: one scan point on a body's board, read by Telemetry alone. */
export function placeScanKind(location: LocationProvider): TaskKind {
  return taskKind({
    id: PLACE_SCAN,
    name: 'Scan point',
    lead: 'telemetry',
    params: PlaceScanParamsSchema,
    baseDuration: (params, state, commanderId): GameDuration => {
      const found = surveyTarget(state, commanderId, params, location);
      return toGameDuration(scanTime(typeof found === 'string' ? 1 : found.body.radius));
    },
    check: (state, commanderId, params) => {
      const found = surveyTarget(state, commanderId, params, location);
      if (typeof found === 'string') return found;
      const { system, body } = found;
      const designation = system.designations.bodies.get(body.id) ?? body.id;
      const problem = location.reachProblem(state, commanderId, system.system.id, body.id);
      if (problem !== undefined) return problem;
      const board = scanBoard(state, system, body);
      if (board === undefined) return `${designation} has no surface to scan.`;
      if (!onBoard(board, params)) {
        return `Plots run from 0 to ${String(board.columns - 1)} across and 0 to ${String(board.rows - 1)} down.`;
      }
      const { budget, remaining } = scanBudget(state, commanderId, system, body, board, location);
      if (budget === 0) return `A detailed or ground survey of ${designation} grants scan points.`;
      if (remaining === 0) return `No scan points left on ${designation}.`;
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
      const { x, y, band } = task.params;
      const n = scansOf(state, commanderId, systemId, body.id).length;
      const reading = scanReading(state, commanderId, system, body, board, { n, x, y, band });
      const next = withScan(state, commanderId, systemId, body.id, {
        n,
        x,
        y,
        band,
        reading,
        at: now,
      });
      return {
        state: next,
        readouts: {
          systemId,
          bodyId: body.id,
          designation: system.designations.bodies.get(body.id) ?? body.id,
          x,
          y,
          band,
          reading,
          remaining: scanBudget(next, commanderId, system, body, board, location).remaining,
        },
      };
    },
  });
}

export const ScanViewSchema = z.strictObject({
  columns: z.number().int().min(1),
  rows: z.number().int().min(1),
  /** Each plot's region ID, row by row; null until a detailed survey maps the regions. */
  regions: z.array(z.string()).nullable(),
  budget: z.number().int().min(0),
  remaining: z.number().int().min(0),
  /** The scans placed so far, with their readings. */
  scans: z.array(
    z.strictObject({
      n: z.number().int().min(0),
      x: z.number().int().min(0),
      y: z.number().int().min(0),
      band: z.enum(SCAN_BANDS),
      reading: z.number().min(0),
    }),
  ),
});
export type ScanView = z.infer<typeof ScanViewSchema>;

/**
 * A body's scan board as its Commander sees it: the grid, the regions once mapped, the points
 * left and the readings. The sources stay hidden. Null until a survey grants points.
 */
export function scanView(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  level: number,
  location: LocationProvider,
): ScanView | null {
  // Cheap checks first: building a board reads the body's deposits, slow to generate.
  const scans = scansOf(state, commanderId, system.system.id, body.id);
  if (
    scans.length === 0 &&
    grantedLevels(state, commanderId, system, body, location).length === 0
  ) {
    return null;
  }
  const board = scanBoard(state, system, body);
  if (board === undefined) return null;
  const { budget, remaining } = scanBudget(state, commanderId, system, body, board, location);
  return {
    columns: board.columns,
    rows: board.rows,
    regions: level >= 2 ? [...board.regions] : null,
    budget,
    remaining,
    scans: scans.map(({ n, x, y, band, reading }) => ({ n, x, y, band, reading })),
  };
}
