// Stored scan results (AR-0138; 0078 98a): each scan's inputs and reading, so the board can be
// redrawn. The board itself is generated (`board.ts`) and never stored.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';

/** What a scan point is tuned to (0078 98a). */
export const SCAN_BANDS = ['metals', 'volatiles', 'biological', 'exotic'] as const;
export type ScanBand = (typeof SCAN_BANDS)[number];

export const ScanBandSchema = z.enum(SCAN_BANDS);

export const ScanSchema = z.strictObject({
  /** The scan's number on this board (0, 1, …): it seeds the scan's noise. */
  n: z.number().int().min(0),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  band: ScanBandSchema,
  /** The signal strength read, noise included (0 and up, one decimal). */
  reading: z.number().min(0),
  at: RealTimestampSchema,
});
export type Scan = z.infer<typeof ScanSchema>;

/** What a Core Sample struck (0100 S4). */
export const SAMPLE_RESULTS = ['core', 'vein-edge', 'off-vein'] as const;
export const SampleResultSchema = z.enum(SAMPLE_RESULTS);
export type SampleResult = z.infer<typeof SampleResultSchema>;

export const CoreSampleSchema = z.strictObject({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  result: SampleResultSchema,
  /** The deposit struck on its core (`d3`, `hidden-1`); null otherwise. */
  sourceId: z.string().nullable(),
  at: RealTimestampSchema,
});
export type CoreSample = z.infer<typeof CoreSampleSchema>;

/** Version 1 (galaxy state 23): a board's scans. */
export const ScanBoardStateV1Schema = z.strictObject({
  scans: z.array(ScanSchema),
});

/** One body's scan board for one Commander: the scans and Core Samples placed on it. */
export const ScanBoardStateSchema = ScanBoardStateV1Schema.extend({
  samples: z.array(CoreSampleSchema),
});
export type ScanBoardState = z.infer<typeof ScanBoardStateSchema>;

/** Version 1 (galaxy state 23). */
export const CommanderScansV1Schema = z.record(z.string(), ScanBoardStateV1Schema);
export type CommanderScansV1 = z.infer<typeof CommanderScansV1Schema>;

/** A Commander's scan boards, keyed `<systemId>/<bodyId>`. */
export const CommanderScansSchema = z.record(z.string(), ScanBoardStateSchema);
export type CommanderScans = z.infer<typeof CommanderScansSchema>;
