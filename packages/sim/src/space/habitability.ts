// Habitability (AR-0072, 0065 10a–10d): six factors, each rated on the tier scale, set a world's
// tier. The rule is shared with terraforming (E20): change one factor's value, rate it again, and
// the tier follows the same way.
//
// The world's tier is its worst factor: one bad factor is enough to force masks, suits or sealed
// habitats, and a terraforming step that lifts the worst factor lifts the world.

import { tuning } from '../tuning/index.js';

/** The tiers, best first (glossary: Habitability). */
export const HABITABILITY_TIERS = ['ideal', 'habitable', 'marginal', 'harsh', 'hostile'] as const;
export type HabitabilityTier = (typeof HABITABILITY_TIERS)[number];

/** The six factors (0065 10a). */
export const HABITABILITY_FACTORS = [
  'gravity',
  'temperature',
  'atmosphere',
  'water',
  'radiation',
  'nativeLife',
] as const;
export type HabitabilityFactor = (typeof HABITABILITY_FACTORS)[number];

export type FactorRatings = Readonly<Record<HabitabilityFactor, HabitabilityTier>>;

export const ATMOSPHERE_KINDS = ['breathable', 'thin', 'toxic', 'none'] as const;
export type AtmosphereKind = (typeof ATMOSPHERE_KINDS)[number];

export const WATER_LEVELS = ['none', 'trace', 'frozen', 'lakes', 'seas', 'oceans'] as const;
export type WaterLevel = (typeof WATER_LEVELS)[number];

/** Native life as a factor: from the body's biosphere (AR-0082); `none` (a lifeless world) is no hazard. */
export type NativeLife = 'none' | { readonly rating: HabitabilityTier };

type Range = readonly [number, number];
type Bands = readonly [Range, Range, Range, Range];

export interface HabitabilityParams {
  readonly gravityBands: Bands;
  readonly temperatureBands: Bands;
  readonly radiationLimits: readonly [number, number, number, number];
  readonly idealPressure: Range;
  readonly crushingPressure: number;
  readonly ceilingSteps: readonly [number, number, number, number, number];
}

let fromTuning: HabitabilityParams | undefined;

/** The habitability numbers from the tuning module (Q95). */
export function habitabilityParamsFromTuning(): HabitabilityParams {
  if (fromTuning === undefined) {
    const h = tuning.habitability;
    fromTuning = {
      gravityBands: h.gravityBands.value,
      temperatureBands: h.temperatureBands.value,
      radiationLimits: h.radiationLimits.value,
      idealPressure: h.idealPressure.value,
      crushingPressure: h.crushingPressure.value,
      ceilingSteps: h.ceilingSteps.value,
    };
  }
  return fromTuning;
}

const tierAt = (index: number): HabitabilityTier => HABITABILITY_TIERS[index] ?? 'hostile';

/** A tier's place on the scale: 0 is Ideal, 4 is Hostile. */
export const tierIndex = (tier: HabitabilityTier): number => HABITABILITY_TIERS.indexOf(tier);

function byBands(value: number, bands: Bands): HabitabilityTier {
  const index = bands.findIndex(([min, max]) => value >= min && value <= max);
  return tierAt(index === -1 ? 4 : index);
}

/** Surface gravity (Earth = 1). */
export function rateGravity(gravity: number, params = habitabilityParamsFromTuning()) {
  return byBands(gravity, params.gravityBands);
}

/** Mean surface temperature in kelvin. */
export function rateTemperature(kelvin: number, params = habitabilityParamsFromTuning()) {
  return byBands(kelvin, params.temperatureBands);
}

/** Surface radiation (Earth = 1). */
export function rateRadiation(radiation: number, params = habitabilityParamsFromTuning()) {
  const index = params.radiationLimits.findIndex((limit) => radiation <= limit);
  return tierAt(index === -1 ? 4 : index);
}

/** An atmosphere's kind and pressure in bars. */
export function rateAtmosphere(
  kind: AtmosphereKind,
  pressure: number,
  params = habitabilityParamsFromTuning(),
): HabitabilityTier {
  if (pressure > params.crushingPressure) return 'hostile';
  switch (kind) {
    case 'breathable':
      return pressure >= params.idealPressure[0] && pressure <= params.idealPressure[1]
        ? 'ideal'
        : 'habitable';
    case 'thin':
      return 'marginal';
    case 'toxic':
    case 'none':
      return 'harsh';
  }
}

const WATER_RATINGS: Readonly<Record<WaterLevel, HabitabilityTier>> = {
  oceans: 'ideal',
  seas: 'ideal',
  lakes: 'habitable',
  frozen: 'marginal',
  trace: 'harsh',
  none: 'harsh',
};

/** Surface water: open water is best; ice can be mined; dry worlds must bring water in. */
export function rateWater(level: WaterLevel): HabitabilityTier {
  return WATER_RATINGS[level];
}

/** Native life: `none` is no hazard. */
export function rateNativeLife(life: NativeLife): HabitabilityTier {
  return life === 'none' ? 'ideal' : life.rating;
}

/** The world's tier: its worst factor (0065 10b). Shared with terraforming. */
export function habitabilityTier(ratings: FactorRatings): HabitabilityTier {
  let worst = 0;
  for (const factor of HABITABILITY_FACTORS) worst = Math.max(worst, tierIndex(ratings[factor]));
  return tierAt(worst);
}

/** True when a tier is at least as good as another (`atLeast('habitable', 'harsh')` is true). */
export function atLeast(tier: HabitabilityTier, floor: HabitabilityTier): boolean {
  return tierIndex(tier) <= tierIndex(floor);
}

/** A tier `steps` better than `tier`, never past Ideal. */
export function improveTier(tier: HabitabilityTier, steps: number): HabitabilityTier {
  return tierAt(Math.max(0, tierIndex(tier) - steps));
}
