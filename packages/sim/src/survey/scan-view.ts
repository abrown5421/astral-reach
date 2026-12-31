// A body's scan board as its Commander sees it (AR-0138, AR-0139): the grid, the regions once
// mapped, the points left, the readings and Core Samples, and the deposits struck on their cores.
// What lies beneath never leaves the API.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import type { Body } from '../space/index.js';
import { scanBoard } from './board.js';
import type { SurveyedSystem } from './generation.js';
import type { LocationProvider } from './location.js';
import { knownStruck } from './charts.js';
import { samplesOf } from './samples.js';
import { SampleResultSchema, ScanBandSchema } from './scan-schema.js';
import { grantedLevels, scanBudget, scansOf } from './scans.js';

const PlotSchema = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0) });

export const ScanViewSchema = z.strictObject({
  columns: z.number().int().min(1),
  rows: z.number().int().min(1),
  /** Each plot's region ID, row by row; null until a detailed survey maps the regions. */
  regions: z.array(z.string()).nullable(),
  budget: z.number().int().min(0),
  remaining: z.number().int().min(0),
  /** The scans placed so far, with their readings. */
  scans: z.array(
    PlotSchema.extend({
      n: z.number().int().min(0),
      band: ScanBandSchema,
      reading: z.number().min(0),
    }),
  ),
  /** The Core Samples taken: core, vein edge or off vein. */
  samples: z.array(PlotSchema.extend({ result: SampleResultSchema })),
  /** Deposits struck on their cores (by the Commander or from a chart they hold): exact amounts and best plots. */
  struck: z.array(
    z.strictObject({
      /** A deposit's ID (`d3`), or a hidden deposit's (`hidden-1`) the baseline missed. */
      id: z.string(),
      kind: z.enum(['vein', 'hidden-seam', 'trace-deposit']),
      material: z.string(),
      amount: z.number().nonnegative(),
      regionId: z.string(),
      bestPlot: PlotSchema,
    }),
  ),
});
export type ScanView = z.infer<typeof ScanViewSchema>;

/** A body's scan board as its Commander sees it; null until a survey grants points. */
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
  const samples = samplesOf(state, commanderId, system.system.id, body.id);
  if (
    scans.length === 0 &&
    samples.length === 0 &&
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
    samples: samples.map(({ x, y, result }) => ({ x, y, result })),
    struck: knownStruck(state, commanderId, system, body).map((d) => ({
      ...d,
      bestPlot: { ...d.bestPlot },
    })),
  };
}
