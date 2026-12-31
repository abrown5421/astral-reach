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

/** One body's scan board for one Commander: the scans placed on it. */
export const ScanBoardStateSchema = z.strictObject({
  scans: z.array(ScanSchema),
});
export type ScanBoardState = z.infer<typeof ScanBoardStateSchema>;

/** A Commander's scan boards, keyed `<systemId>/<bodyId>`. */
export const CommanderScansSchema = z.record(z.string(), ScanBoardStateSchema);
export type CommanderScans = z.infer<typeof CommanderScansSchema>;
