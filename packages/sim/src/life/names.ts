// Native names and species names (AR-0089, 0054, 0035): seeded facts written by the writing layer,
// with template name generators as the fallback (templates/v3.ts). Nothing reads a name to make a
// decision.
//
// Native names: an Enclave's own name and the names of the bodies it holds, in its language. The
// language comes from its archetype (one of five sound families) and its founding culture (a
// disciplined culture clips its names to two syllables). Each name's subject seeds its picks, so an
// Enclave's worlds sound alike but differ.
//
// Species names: a scientific-style designation (genus and an epithet that follows its habitat or
// home world) and a common name from its role, shape and home world, as crews would call it.

import { z } from 'zod';
import { defineTextType } from '../text/types.js';
import type { LifeConditions } from './biosphere.js';
import type { Enclave, EnclaveArchetype, Species } from './schemas.js';

/** The sound families of native languages, by archetype. */
export const LANGUAGE_FAMILIES = ['hard', 'flowing', 'chitter', 'stately', 'drifting'] as const;
export type LanguageFamily = (typeof LANGUAGE_FAMILIES)[number];

export const LANGUAGE_BY_ARCHETYPE: Readonly<Record<EnclaveArchetype, LanguageFamily>> = {
  'hive-collective': 'chitter',
  'machine-collective': 'chitter',
  'warrior-caste': 'hard',
  'penal-colony': 'hard',
  'scavenger-clans': 'hard',
  syndicate: 'hard',
  theocracy: 'flowing',
  'agrarian-commune': 'flowing',
  'mystic-wanderers': 'flowing',
  'symbiotic-biosphere': 'flowing',
  'merchant-houses': 'stately',
  'scholar-council': 'stately',
  federation: 'stately',
  oligarchy: 'stately',
  'nomad-fleets': 'drifting',
  isolationists: 'drifting',
};

/** A disciplined founding culture clips its names to two syllables. */
const CLIPPED_DISCIPLINE = 60;

const flags = <const K extends readonly string[]>(keys: K) =>
  z.strictObject(
    Object.fromEntries(keys.map((k) => [k, z.boolean()])) as Record<K[number], z.ZodBoolean>,
  );

const familyFacts = flags(LANGUAGE_FAMILIES);

const oneOf = <K extends string>(keys: readonly K[], on: K) =>
  Object.fromEntries(keys.map((k) => [k, k === on])) as Record<K, boolean>;

export const nativeName = defineTextType({
  id: 'native-name',
  tier: 'event',
  delivery: 'short',
  maxLength: 40,
  facts: z.strictObject({ language: familyFacts, clipped: z.boolean() }),
  examples: LANGUAGE_FAMILIES.flatMap((f) => [
    { language: oneOf(LANGUAGE_FAMILIES, f), clipped: false },
    { language: oneOf(LANGUAGE_FAMILIES, f), clipped: true },
  ]),
});
export type NativeNameFacts = z.infer<typeof nativeName.facts>;

/** The facts of every native name in an Enclave's language: its own and its bodies'. */
export function nativeNameFacts(enclave: Enclave): NativeNameFacts {
  const founding = enclave.cultures[0];
  return {
    language: oneOf(LANGUAGE_FAMILIES, LANGUAGE_BY_ARCHETYPE[enclave.civilization.archetype]),
    clipped: (founding?.discipline ?? 0) >= CLIPPED_DISCIPLINE,
  };
}

/** The text subject of an Enclave's own name: its ID. */
export function enclaveNameSubject(enclaveId: string): string {
  return enclaveId;
}

/** The text subject of a body's native name (system IDs hold `:`, which subjects can't). */
export function bodyNameSubject(systemId: string, bodyId: string): string {
  return `${systemId.replaceAll(':', '_')}.${bodyId}`;
}

/** The text subject of a species' names and description (species IDs are `<bodyId>:sp<n>`). */
export function speciesNameSubject(systemId: string, speciesId: string): string {
  return `${systemId.replaceAll(':', '_')}.${speciesId.replaceAll(':', '_')}`;
}

// ---------------------------------------------------------------------------------------------
// Species names

/** What a species' epithet follows, first match wins (templates/v3.ts). */
const EPITHET_KEYS = ['aquatic', 'aerial', 'burrowing', 'heavy', 'light', 'cold', 'hot'] as const;

export const speciesName = defineTextType({
  id: 'species-name',
  tier: 'event',
  delivery: 'short',
  maxLength: 40,
  facts: flags(EPITHET_KEYS),
  examples: [
    oneOf(EPITHET_KEYS, 'aquatic'),
    oneOf(EPITHET_KEYS, 'heavy'),
    oneOf(EPITHET_KEYS, 'cold'),
    Object.fromEntries(EPITHET_KEYS.map((k) => [k, false])) as Record<
      (typeof EPITHET_KEYS)[number],
      boolean
    >,
  ],
});
export type SpeciesNameFacts = z.infer<typeof speciesName.facts>;

const HEAVY_G = 1.4;
const LIGHT_G = 0.6;
const COLD_K = 240;
const HOT_K = 320;

/** A species' scientific-style name facts, from its habitat and home world. */
export function speciesNameFacts(species: Species, home: LifeConditions): SpeciesNameFacts {
  return {
    aquatic: species.habitat === 'water',
    aerial: species.habitat === 'air',
    burrowing: species.habitat === 'underground',
    heavy: home.gravity >= HEAVY_G,
    light: home.gravity <= LIGHT_G,
    cold: home.temperature <= COLD_K,
    hot: home.temperature >= HOT_K,
  };
}

const word = z.string().min(1).max(16);

export const speciesCommonName = defineTextType({
  id: 'species-common-name',
  tier: 'event',
  delivery: 'short',
  maxLength: 40,
  facts: z.strictObject({ feature: word, nounA: word, nounB: word, nounC: word }),
  examples: [
    { feature: 'squat', nounA: 'grazer', nounB: 'browser', nounC: 'cropper' },
    { feature: 'frost', nounA: 'stalker', nounB: 'hunter', nounC: 'prowler' },
    {
      feature: 'x'.repeat(16),
      nounA: 'y'.repeat(16),
      nounB: 'y'.repeat(16),
      nounC: 'y'.repeat(16),
    },
  ],
});
export type SpeciesCommonNameFacts = z.infer<typeof speciesCommonName.facts>;

/** A species' common name facts: a feature from its home world and body, and three synonyms for its role. */
export function speciesCommonNameFacts(
  species: Species,
  home: LifeConditions,
): SpeciesCommonNameFacts {
  const [nounA, nounB, nounC] = nounsOf(species);
  return { feature: featureOf(species, home), nounA, nounB, nounC };
}

function featureOf(species: Species, home: LifeConditions): string {
  const senses = species.body.senses;
  const length = species.body.lengthMeters ?? 0;
  if (species.biochemistry === 'energy') return 'glimmer';
  if (species.biochemistry === 'synthetic') return 'iron';
  if (home.gravity >= HEAVY_G) return 'squat';
  if (home.gravity <= LIGHT_G && length >= 1) return 'stilt';
  if (home.radiation >= 4) return 'shellback';
  if (home.temperature <= COLD_K) return 'frost';
  if (home.temperature >= HOT_K) return 'ember';
  if (senses.includes('infrared')) return 'dusk-eyed';
  if (senses.includes('ultraviolet')) return 'bright-eyed';
  if (length >= 5) return 'great';
  if (length < 0.05) return 'lesser';
  return 'common';
}

function nounsOf(species: Species): [string, string, string] {
  const { trophicRole } = species.metabolism;
  const plan = species.body.plan;
  if (species.biochemistry === 'energy') return ['wisp', 'flicker', 'glow'];
  if (species.biochemistry === 'synthetic') return ['drone', 'walker', 'construct'];
  if (species.form === 'distributed' || species.form === 'colonial') {
    return trophicRole === 'producer' ? ['mat', 'bloom', 'film'] : ['swarm', 'cloud', 'host'];
  }
  if (trophicRole === 'producer') {
    return plan === 'sessile' ? ['frond', 'stalk', 'spire'] : ['drifter', 'float', 'sail'];
  }
  if (species.habitat === 'water') {
    return trophicRole === 'predator'
      ? ['hunter', 'shark', 'lancer']
      : ['swimmer', 'finner', 'glider'];
  }
  if (species.habitat === 'air' || plan === 'winged') {
    return trophicRole === 'predator'
      ? ['raptor', 'stooper', 'kite']
      : ['flier', 'skimmer', 'wing'];
  }
  if (species.habitat === 'underground') return ['delver', 'borer', 'tunneler'];
  switch (trophicRole) {
    case 'grazer':
      return ['grazer', 'browser', 'cropper'];
    case 'predator':
      return ['stalker', 'hunter', 'prowler'];
    case 'scavenger':
      return ['picker', 'gleaner', 'scavenger'];
    default:
      return ['forager', 'rooter', 'roamer'];
  }
}
