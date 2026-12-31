// Estimates and survey capability (AR-0135; 0054 8g, 0100 S3). Survey results are estimates with a
// range: "iron ore, roughly 2,000–6,000 kg". Survey level and survey capability narrow it.
//
// A range's spread is a ratio (high ÷ low): one value per survey level, tightened per capability
// tier above the first. Where the truth sits inside it is seeded per Commander, body and deposit,
// and stays put as the range narrows, so a narrower range always lies inside a wider one. Rounding
// goes outward, so the range always contains the truth. Nothing is stored (0100 S1): ranges are
// worked out from the seed, the stored level and the stored capability.

import { z } from 'zod';
import { departmentsOf } from '../departments/access.js';
import type { GalaxyState } from '../galaxy/index.js';
import { surveyCapabilityTier } from '../milestones/unlocks.js';
import { tuning } from '../tuning/index.js';
import { surveyRng } from './generation.js';

/** Science's bonus capability tiers at levels 1 to 5 (Q105). */
export function scienceBonus(scienceLevel: number): number {
  const bonus = tuning.surveying.scienceCapabilityBonus.value;
  return bonus[Math.min(Math.max(scienceLevel, 1), bonus.length) - 1] as number;
}

/**
 * The survey capability tier now (0054 8g, 0100 S3): from milestones (the unlock registry) plus
 * Science's level.
 */
export function surveyCapability(state: GalaxyState, commanderId: string): number {
  const science = departmentsOf(state, commanderId)?.science.level ?? 1;
  return surveyCapabilityTier(state, commanderId) + scienceBonus(science);
}

/** A range's spread (high ÷ low) at a survey level (2 or 3) and capability tier (Q105). */
export function spreadFor(level: 2 | 3, capability: number): number {
  const s = tuning.surveying.estimateSpread.value;
  const base = level === 2 ? s.detailed : s.ground;
  return 1 + (base - 1) * s.narrowingPerTier ** (Math.max(capability, 1) - 1);
}

/** Rounds down (or up) to two significant figures. */
function roundTo2(value: number, direction: 'down' | 'up'): number {
  if (value <= 0) return 0;
  const magnitude = 10 ** (Math.floor(Math.log10(value)) - 1);
  const scaled = value / magnitude;
  const rounded = direction === 'down' ? Math.floor(scaled) : Math.ceil(scaled);
  // Clean up binary fractions below 10 (e.g. 0.30000000000000004).
  return Number((rounded * magnitude).toPrecision(2));
}

export const EstimateSchema = z.strictObject({
  /** Kilograms, rounded down to two significant figures. */
  low: z.number().nonnegative(),
  /** Kilograms, rounded up to two significant figures. */
  high: z.number().nonnegative(),
  /** "roughly 2,000–6,000 kg" */
  text: z.string(),
});
export type Estimate = z.infer<typeof EstimateSchema>;

/** Groups thousands with commas (locale-free, so every server and test agrees). */
export function groupThousands(value: number): string {
  const [whole, fraction] = String(value).split('.');
  const grouped = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** Where the truth sits in a range (0 to 1), seeded per Commander, body and deposit. */
export function placement(
  state: GalaxyState,
  commanderId: string,
  key: { readonly systemId: string; readonly bodyId: string; readonly depositId: string },
): number {
  return surveyRng(
    state,
    'estimate',
    `${commanderId}/${key.systemId}/${key.bodyId}/${key.depositId}`,
  ).nextFloat();
}

/**
 * The estimate of an amount (kg) at a survey level and capability, with the truth at `place` (0 to
 * 1) within the range. Contains the truth; narrower for a higher level or capability.
 */
export function estimateAmount(
  amountKg: number,
  level: 2 | 3,
  capability: number,
  place: number,
): Estimate {
  const spread = spreadFor(level, capability);
  // Rounding goes outward; the clamps guard against floating-point error at the edges.
  const low = Math.min(roundTo2(amountKg / spread ** place, 'down'), amountKg);
  const high = Math.max(roundTo2(amountKg * spread ** (1 - place), 'up'), amountKg);
  return { low, high, text: `roughly ${groupThousands(low)}–${groupThousands(high)} kg` };
}
