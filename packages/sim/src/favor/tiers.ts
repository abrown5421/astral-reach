// Favor tiers (0029 §1): a favor value from 0 to 100 shown as one of seven tiers. Each range
// includes its lower bound and excludes its upper bound, except Loved, which includes 100.

import { z } from 'zod';

/** The favor tiers, lowest first (glossary: Favor Tier; 0029). */
export const FAVOR_TIERS = [
  'hated',
  'hostile',
  'unfriendly',
  'neutral',
  'friendly',
  'allied',
  'loved',
] as const;
export const FavorTierSchema = z.enum(FAVOR_TIERS);
export type FavorTier = z.infer<typeof FavorTierSchema>;

/** Each tier's lower bound, exactly as 0029's table. */
export const FAVOR_TIER_FLOORS: Readonly<Record<FavorTier, number>> = Object.freeze({
  hated: 0,
  hostile: 14.29,
  unfriendly: 28.57,
  neutral: 42.86,
  friendly: 57.14,
  allied: 71.43,
  loved: 85.71,
});

/** The lowest and highest favor. */
export const FAVOR_MIN = 0;
export const FAVOR_MAX = 100;

/** A favor value, 0 to 100. */
export const FavorValueSchema = z.number().min(FAVOR_MIN).max(FAVOR_MAX);

/**
 * How far below a tier's floor a value may sit and still count as that tier: rounding slack only.
 * Combined favor is an influence-weighted average, so factions held exactly at a floor by the
 * one-tier cap can average to a hair below it (14.29 − 3 × 10⁻¹⁵); without the slack that reads as
 * the tier below, and one event would cross two tiers (AR-0131).
 */
const TIER_SLACK = 1e-9;

/** The tier a favor value falls in. */
export function favorTier(value: number): FavorTier {
  for (let i = FAVOR_TIERS.length - 1; i > 0; i--) {
    const tier = FAVOR_TIERS[i] as FavorTier;
    if (value + TIER_SLACK >= FAVOR_TIER_FLOORS[tier]) return tier;
  }
  return 'hated';
}

/** A tier's position, 0 (Hated) to 6 (Loved). */
export const favorTierIndex = (tier: FavorTier): number => FAVOR_TIERS.indexOf(tier);

/** Whether `tier` is `min` or better. */
export const tierAtLeast = (tier: FavorTier, min: FavorTier): boolean =>
  favorTierIndex(tier) >= favorTierIndex(min);

/**
 * The lowest value one event may leave a capped holding at (0099 F5): the bottom of the tier
 * below `value`'s, or 0 from Hated.
 */
export function oneTierFloor(value: number): number {
  const index = favorTierIndex(favorTier(value));
  return index === 0 ? FAVOR_MIN : FAVOR_TIER_FLOORS[FAVOR_TIERS[index - 1] as FavorTier];
}

/** Keeps a value within 0 to 100. */
export const clampFavor = (value: number): number =>
  Math.min(FAVOR_MAX, Math.max(FAVOR_MIN, value));
