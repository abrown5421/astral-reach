// The jump table and jump time (AR-0150; travel.md, 0101): what a jump costs in NT-9 at A.R.I.
// Standard Navigation's price, and how long it takes.

import { toGameDuration, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';

/** NT-9 for a jump at the jump table's price (travel.md). */
export function jumpTableCost(ly: number): number {
  const table = tuning.jumps.nt9Table.value;
  for (const [upTo, kg] of table) if (ly <= upTo) return kg;
  return (table.at(-1) as readonly [number, number])[1];
}

/** The smallest jump's NT-9: less than this left, and the vessel can't jump at all. */
export function cheapestJump(): number {
  return Math.min(...tuning.jumps.nt9Table.value.map(([, kg]) => kg));
}

/** How long a jump takes: 1–3 real minutes, scaled by distance (0101). */
export function jumpTime(ly: number): GameDuration {
  const { least, most, farthest } = tuning.jumps.time.value;
  const share = Math.min(1, Math.log10(1 + Math.max(0, ly)) / Math.log10(1 + farthest));
  return toGameDuration(least + (most - least) * share);
}
