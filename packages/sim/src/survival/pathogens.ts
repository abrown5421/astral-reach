// Pathogens (AR-0168; 0041 79e, 79k, 0078 98d): every galaxy has its own diseases. The seed rolls
// each pathogen's infection type and traits; nothing about them is stored (CLAUDE.md architecture
// rule 6). The writing layer names them later (0035).
//
// - **Virulence:** the step an outbreak starts at (1–3, Mild or Serious), before the milestone
//   raises it (0042 80b).
// - **Lethality:** a factor on deaths from Serious up.
// - **Clearing:** the chance a Mild outbreak clears up on its own at each step (0042 80c).
// - **Tier:** the milestone tier from which it can appear: exploring further and climbing the
//   milestone ladder brings new threats (0041 79e).
// Later traits (symptoms and lab-test signatures for the pathogen puzzle, AR-0170) roll from their
// own streams, so adding them never changes these.

import type { GalaxyState } from '../galaxy/index.js';
import { surveyRng } from '../survey/index.js';
import { tuning } from '../tuning/index.js';

export const INFECTION_TYPES = ['viral', 'bacterial', 'fungal'] as const;
export type InfectionType = (typeof INFECTION_TYPES)[number];

export interface Pathogen {
  readonly id: string;
  readonly type: InfectionType;
  /** The step an outbreak starts at, 1–3, before the milestone. */
  readonly virulence: number;
  /** A factor on deaths. */
  readonly lethality: number;
  /** The chance a Mild outbreak clears up on its own at each step. */
  readonly clearChance: number;
  /** The milestone tier (0–3) from which it can strike. */
  readonly tier: number;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The galaxy's pathogens, from its seed. */
export function galaxyPathogens(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
): readonly Pathogen[] {
  const p = tuning.survival.outbreaks.value.pathogens;
  const out: Pathogen[] = [];
  for (let i = 0; i < p.perType * INFECTION_TYPES.length; i++) {
    const type = INFECTION_TYPES[i % INFECTION_TYPES.length] as InfectionType;
    const rng = surveyRng(state, 'pathogen', String(i));
    out.push({
      id: `pathogen-${String(i + 1)}`,
      type,
      virulence: rng.nextInt(1, 3),
      lethality: round3(rng.range(p.lethality[0], p.lethality[1])),
      clearChance: round3(rng.range(p.clearChance[0], p.clearChance[1])),
      // A third of them strike from the start; the rest wait for later tiers.
      tier: Math.min(3, Math.floor(rng.range(0, 4.5))),
    });
  }
  return Object.freeze(out);
}

/** A pathogen by ID. */
export function pathogenOf(state: Pick<GalaxyState, 'seed' | 'generatorVersion'>, id: string) {
  return galaxyPathogens(state).find((p) => p.id === id);
}
