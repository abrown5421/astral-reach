// Pathogen traits for the pathogen puzzle (AR-0170; 0078 98d): what each seeded pathogen looks like
// to the crew and to the lab. They roll from their own stream, so the traits AR-0168 rolled
// (virulence, lethality, clearing, tier) never change, and nothing here is stored (CLAUDE.md
// architecture rule 6).
//
// - **Symptoms:** two of five. An outbreak presents one of its pathogen's two, free to see.
// - **Spreads by:** the exposure sources it can come by (four of five). Free to see too: the
//   outbreak's source rules out the candidates that can't come that way.
// - **Lab signatures**, each read by one lab test: how a culture grows, how it takes a stain, its
//   sequence family on the sequencing panel, and where it lives (exposure tracing).

import type { GalaxyState } from '../galaxy/index.js';
import { surveyRng } from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import {
  EXPOSURE_SOURCES,
  LAB_TESTS,
  type ExposureSource,
  type LabTest,
} from './outbreaks-schema.js';
import { galaxyPathogens, type InfectionType, type Pathogen } from './pathogens.js';

export const SYMPTOMS = ['fever', 'cough', 'rash', 'fatigue', 'tremors'] as const;
export type Symptom = (typeof SYMPTOMS)[number];

export const LAB_TEST_NAMES: Readonly<Record<LabTest, string>> = {
  culture: 'Culture',
  stain: 'Stain',
  'sequencing-panel': 'Sequencing Panel',
  'exposure-tracing': 'Exposure Tracing',
};

/** What each lab test can read. */
export const LAB_RESULTS = {
  culture: ['fast growth', 'slow growth', 'no growth'],
  stain: ['positive', 'negative', 'mixed'],
  'sequencing-panel': ['family A', 'family B', 'family C', 'family D'],
  'exposure-tracing': ['fauna', 'flora', 'water', 'soil'],
} as const satisfies Record<LabTest, readonly string[]>;

export interface PathogenTraits {
  readonly pathogenId: string;
  readonly type: InfectionType;
  readonly symptoms: readonly Symptom[];
  readonly spreadsBy: readonly ExposureSource[];
  /** The result each lab test reads for it. */
  readonly signatures: Readonly<Record<LabTest, string>>;
}

/** A pathogen's traits, from the seed. */
export function pathogenTraits(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
  pathogen: Pathogen,
): PathogenTraits {
  const t = tuning.survival.lab.value;
  const rng = surveyRng(state, 'pathogen-traits', pathogen.id);
  const shown = rng.shuffle(SYMPTOMS).slice(0, t.symptoms);
  const symptoms = SYMPTOMS.filter((s) => shown.includes(s));
  const spreads = rng.shuffle(EXPOSURE_SOURCES).slice(0, t.spreadsBy);
  const signatures = Object.fromEntries(
    LAB_TESTS.map((test) => [test, rng.pick(LAB_RESULTS[test])]),
  ) as Record<LabTest, string>;
  return {
    pathogenId: pathogen.id,
    type: pathogen.type,
    symptoms,
    spreadsBy: EXPOSURE_SOURCES.filter((s) => spreads.includes(s)),
    signatures,
  };
}

/** Every pathogen's traits, in the galaxy's order. */
export function galaxyPathogenTraits(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
): readonly PathogenTraits[] {
  return galaxyPathogens(state).map((p) => pathogenTraits(state, p));
}

/** Whether a pathogen can come by a source. */
export function spreadsBy(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
  pathogen: Pathogen,
  source: ExposureSource,
): boolean {
  return pathogenTraits(state, pathogen).spreadsBy.includes(source);
}
