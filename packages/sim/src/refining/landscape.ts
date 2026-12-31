// The refining landscape (AR-0157; 0060 40a, R1–R2, R6): a hidden, seeded map from refinery
// settings to what comes out, the same across a whole galaxy, so Processes can be shared and
// traded within it and no outside wiki spoils it.
//
// The refinery has three settings, Temperature, Field Strength and Gravity Gradient, of 7 steps
// each (343 combinations). Each behavior has peaks, and each peak is a different kind of Process:
// high-yield (less ore, slower), fast (quicker, more ore), clean (few byproducts) or dirty (many
// byproducts). NT-7 and NT-8 peaks are broad; NT-9's are narrow; the unstable behaviors (NT-1 to
// NT-6) sit at the dangerous edges.
//
// `refine` is pure: settings, ore and its grade in, a spectrum out (each behavior's share and kg),
// with how the run's time scales and how wild the settings are (for incident odds, AR-0158). Grade
// only changes how much ore is needed (R6).

import { z } from 'zod';
import {
  NUTRILLIUM_IDS,
  UNSTABLE_IDS,
  type NutrilliumId,
  type UnstableId,
} from '../nutrillium/behaviors.js';
import type { Rng, Seed } from '../rng/index.js';
import type { GenerationTools } from '../space/shape.js';
import type { OreGrade } from '../space/index.js';
import { fingerprintHash } from '../space/fingerprint.js';
import { tuning } from '../tuning/index.js';

export const REFINERY_SETTINGS = ['temperature', 'fieldStrength', 'gravityGradient'] as const;
export type RefinerySetting = (typeof REFINERY_SETTINGS)[number];

export const SETTING_NAMES: Readonly<Record<RefinerySetting, string>> = {
  temperature: 'Temperature',
  fieldStrength: 'Field Strength',
  gravityGradient: 'Gravity Gradient',
};

/** Steps 1 to 7 on each setting. */
export const STEPS = 7;
const StepSchema = z.number().int().min(1).max(STEPS);

export const SettingsSchema = z.strictObject({
  temperature: StepSchema,
  fieldStrength: StepSchema,
  gravityGradient: StepSchema,
});
export type Settings = z.infer<typeof SettingsSchema>;

export const PROCESS_VARIANTS = ['high-yield', 'fast', 'clean', 'dirty'] as const;
export const ProcessVariantSchema = z.enum(PROCESS_VARIANTS);
export type ProcessVariant = z.infer<typeof ProcessVariantSchema>;

export interface Peak {
  readonly behavior: NutrilliumId;
  readonly variant: ProcessVariant;
  readonly at: Settings;
  /** How far, in steps, the peak reaches: broad for NT-7 and NT-8, narrow for NT-9. */
  readonly width: number;
  /** A dirty peak's byproduct. */
  readonly byproduct: UnstableId | null;
}

export interface RefiningLandscape {
  readonly peaks: readonly Peak[];
}

const STABLE = ['nt-7', 'nt-8', 'nt-9'] as const;
type Stable = (typeof STABLE)[number];

const steps = (s: Settings) => [s.temperature, s.fieldStrength, s.gravityGradient] as const;
const settingsOf = ([
  temperature,
  fieldStrength,
  gravityGradient,
]: readonly number[]): Settings => ({
  temperature: temperature as number,
  fieldStrength: fieldStrength as number,
  gravityGradient: gravityGradient as number,
});

function distance2(a: Settings, b: Settings): number {
  const [a1, a2, a3] = steps(a);
  const [b1, b2, b3] = steps(b);
  return (a1 - b1) ** 2 + (a2 - b2) ** 2 + (a3 - b3) ** 2;
}

/** How many of the settings are at an edge (step 1 or 7): 0 to 3. Wild settings are risky. */
export function edgeness(settings: Settings): number {
  return steps(settings).filter((s) => s === 1 || s === STEPS).length;
}

const interior = (rng: Rng) => rng.nextInt(2, STEPS - 1);

/** Generates a galaxy's refining landscape from its seed. */
export function generateRefiningLandscape(
  galaxySeed: Seed,
  tools: GenerationTools,
): RefiningLandscape {
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'refining', 'landscape'));
  const shape = tuning.refining.landscape.value;
  const peaks: Peak[] = [];
  const free = (at: Settings) => peaks.every((p) => distance2(p.at, at) >= 2);
  const place = (draw: () => Settings): Settings => {
    for (let i = 0; i < 50; i += 1) {
      const at = draw();
      if (free(at)) return at;
    }
    return draw();
  };
  for (const behavior of STABLE) {
    const count = shape.peaks[behavior];
    const variants = rng.shuffle(PROCESS_VARIANTS).slice(0, count);
    for (const variant of variants) {
      const at = place(() => settingsOf([interior(rng), interior(rng), interior(rng)]));
      peaks.push({
        behavior,
        variant,
        at,
        width: shape.width[behavior],
        byproduct: variant === 'dirty' ? rng.pick(UNSTABLE_IDS) : null,
      });
    }
  }
  // The unstable behaviors at the edges: one setting pinned to step 1 or 7.
  for (const behavior of UNSTABLE_IDS) {
    const at = place(() => {
      const s = [interior(rng), interior(rng), interior(rng)];
      s[rng.nextInt(0, 2)] = rng.chance(0.5) ? 1 : STEPS;
      return settingsOf(s);
    });
    peaks.push({
      behavior,
      variant: rng.pick(PROCESS_VARIANTS),
      at,
      width: shape.width.unstable,
      byproduct: null,
    });
  }
  return { peaks };
}

/** How strongly a peak acts at some settings (0–1). */
function strength(peak: Peak, settings: Settings): number {
  return Math.exp(-distance2(peak.at, settings) / (2 * peak.width ** 2));
}

export interface SpectrumLine {
  readonly behavior: NutrilliumId;
  /** Its share of the output by mass (0–1). */
  readonly share: number;
  /** kg made. */
  readonly kg: number;
}

export interface Refined {
  /** NT-1 to NT-9, in order. */
  readonly spectrum: readonly SpectrumLine[];
  /** The strongest peak these settings reach and how strongly, or null near none. */
  readonly peak: {
    readonly behavior: NutrilliumId;
    readonly variant: ProcessVariant;
    readonly strength: number;
  } | null;
  /** How the run's time scales with the peak's variant (fast is quicker, high-yield slower). */
  readonly timeFactor: number;
  /** How many settings sit at an edge (0–3). */
  readonly edgeness: number;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** What refining `oreKg` of ore of a grade at some settings makes. */
export function refine(
  landscape: RefiningLandscape,
  settings: Settings,
  oreKg: number,
  grade: OreGrade,
): Refined {
  const r = tuning.refining.landscape.value;
  const edge = edgeness(settings);
  const best = new Map<NutrilliumId, number>();
  let dominant: { peak: Peak; strength: number } | null = null;
  const byproducts = new Map<NutrilliumId, number>();
  for (const peak of landscape.peaks) {
    const s = strength(peak, settings);
    best.set(peak.behavior, Math.max(best.get(peak.behavior) ?? 0, s));
    if (dominant === null || s > dominant.strength) dominant = { peak, strength: s };
    if (peak.byproduct !== null) {
      byproducts.set(peak.byproduct, (byproducts.get(peak.byproduct) ?? 0) + r.dirtySpill * s);
    }
  }
  const strong = dominant !== null && dominant.strength >= r.peakThreshold ? dominant : null;
  const clean = strong?.peak.variant === 'clean' ? r.cleanBackground : 1;
  const weights = NUTRILLIUM_IDS.map((behavior) => {
    const unstable = (UNSTABLE_IDS as readonly string[]).includes(behavior);
    const background = (r.background + (unstable ? r.edgeBackground * edge : 0)) * clean;
    return (best.get(behavior) ?? 0) + (byproducts.get(behavior) ?? 0) + background;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  const ore = oreKg / tuning.refining.gradeOre.value[grade];
  const spectrum = NUTRILLIUM_IDS.map((behavior, i) => {
    const share = (weights[i] as number) / total;
    const quality = r.offPeak + (1 - r.offPeak) * (best.get(behavior) ?? 0);
    const efficiency =
      strong !== null && strong.peak.behavior === behavior ? r.efficiency[strong.peak.variant] : 1;
    const orePer =
      r.orePer[
        (STABLE as readonly string[]).includes(behavior) ? (behavior as Stable) : 'unstable'
      ];
    return {
      behavior,
      share: round4(share),
      kg: round4((ore * share * quality * efficiency) / orePer),
    };
  });
  return {
    spectrum,
    peak:
      dominant === null
        ? null
        : {
            behavior: dominant.peak.behavior,
            variant: dominant.peak.variant,
            strength: round4(dominant.strength),
          },
    timeFactor: strong === null ? 1 : r.timeFactor[strong.peak.variant],
    edgeness: edge,
  };
}

/** The refining part of a generator version's fingerprint (AR-0157): peak counts and a hash. */
export function refiningFingerprint(landscape: RefiningLandscape) {
  const count = (behavior: NutrilliumId) =>
    landscape.peaks.filter((p) => p.behavior === behavior).length;
  return {
    peaks: landscape.peaks.length,
    nt9: count('nt-9'),
    first: landscape.peaks[0] ?? null,
    hash: fingerprintHash(landscape),
  };
}
