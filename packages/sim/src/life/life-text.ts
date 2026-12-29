// Life text (AR-0089, 0035, 0093): the Enclave profile (showcase) and the species description
// (description), written by template from seeded facts (templates/v3.ts), with AI later (E33).
// The facts builders turn traits into the words a template needs, so every claim in the text comes
// from a fact. Profiles hold only what any Commander in contact may know: no A.R.I. opinion, no
// View of Uplift. Species descriptions explain a species' body through its home world (0036, "physics
// shapes life").

import { z } from 'zod';
import { defineTextType } from '../text/types.js';
import type { LifeConditions } from './biosphere.js';
import type { Biochemistry, Enclave, EnclaveArchetype, Species } from './schemas.js';

const name = z.string().min(1).max(40);
const word = z.string().min(1).max(24);
const flagsOf = <const K extends readonly string[]>(keys: K) =>
  z.strictObject(
    Object.fromEntries(keys.map((k) => [k, z.boolean()])) as Record<K[number], z.ZodBoolean>,
  );
const oneOf = <K extends string>(keys: readonly K[], on: K | null) =>
  Object.fromEntries(keys.map((k) => [k, k === on])) as Record<K, boolean>;

// ---------------------------------------------------------------------------------------------
// Enclave profile

/** Archetype keys as template fact names (template paths can't hold `-`). */
export const ARCHETYPE_FACT_KEYS: Readonly<Record<EnclaveArchetype, string>> = {
  'hive-collective': 'hiveCollective',
  'merchant-houses': 'merchantHouses',
  theocracy: 'theocracy',
  'warrior-caste': 'warriorCaste',
  'scholar-council': 'scholarCouncil',
  'nomad-fleets': 'nomadFleets',
  'machine-collective': 'machineCollective',
  isolationists: 'isolationists',
  'agrarian-commune': 'agrarianCommune',
  federation: 'federation',
  oligarchy: 'oligarchy',
  'mystic-wanderers': 'mysticWanderers',
  syndicate: 'syndicate',
  'penal-colony': 'penalColony',
  'scavenger-clans': 'scavengerClans',
  'symbiotic-biosphere': 'symbioticBiosphere',
};
const ARCHETYPE_KEYS = Object.values(ARCHETYPE_FACT_KEYS);

/** The glossary names of the archetypes (0095). */
export const ARCHETYPE_LABELS: Readonly<Record<EnclaveArchetype, string>> = {
  'hive-collective': 'Hive Collective',
  'merchant-houses': 'Merchant Houses',
  theocracy: 'Theocracy',
  'warrior-caste': 'Warrior Caste',
  'scholar-council': 'Scholar Council',
  'nomad-fleets': 'Nomad Fleets',
  'machine-collective': 'Machine Collective',
  isolationists: 'Isolationists',
  'agrarian-commune': 'Agrarian Commune',
  federation: 'Federation',
  oligarchy: 'Oligarchy',
  'mystic-wanderers': 'Mystic Wanderers',
  syndicate: 'Syndicate',
  'penal-colony': 'Penal Colony',
  'scavenger-clans': 'Scavenger Clans',
  'symbiotic-biosphere': 'Symbiotic Biosphere',
};

const GOVERNMENT_WORDS: Readonly<Record<string, string>> = {
  assembly: 'assembly',
  council: 'council',
  monarchy: 'monarchy',
  oligarchy: 'oligarchy',
  dictatorship: 'dictatorship',
  technocracy: 'technocracy',
  theocracy: 'theocracy',
  corporate: 'corporate board',
  clan: 'clan council',
  collective: 'collective',
  hive: 'hive mind',
};

const TYPE_KEYS = ['preSpacefaring', 'localSpacefarer', 'interstellarPower'] as const;

export const enclaveProfile = defineTextType({
  id: 'enclave-profile',
  tier: 'showcase',
  delivery: 'long',
  maxLength: 2_000,
  facts: z.strictObject({
    name,
    homeWorldName: name,
    founderName: name,
    archetypeLabel: word,
    archetype: flagsOf(ARCHETYPE_KEYS),
    type: flagsOf(TYPE_KEYS),
    government: word,
    values: z.array(word).min(1).max(3),
    cultureCount: z.number().int().min(1).max(9),
    factionCount: z.number().int().min(0).max(9),
    technology: word,
    disposition: word,
    posture: word,
    knowsNt9: z.boolean(),
    systemsHeld: z.number().int().min(1).max(99),
    sectorsHeld: z.number().int().min(0).max(9),
    exiled: z.boolean(),
    exilerName: z.string().max(40),
  }),
  examples: [
    ...Object.entries(ARCHETYPE_FACT_KEYS).map(([archetype, key], i) => ({
      name: ['Velorai', 'Krathun', 'Ithesh', 'Sorvane'][i % 4] ?? 'Velorai',
      homeWorldName: ['Aelu', 'Durrak', 'Tikkat', 'Corvaine'][i % 4] ?? 'Aelu',
      founderName: ['squat forager', 'frost stalker', 'common roamer'][i % 3] ?? 'common roamer',
      archetypeLabel: ARCHETYPE_LABELS[archetype as EnclaveArchetype],
      archetype: oneOf(ARCHETYPE_KEYS, key),
      type: oneOf(TYPE_KEYS, TYPE_KEYS[i % 3] ?? 'preSpacefaring'),
      government: 'council',
      values: i % 2 === 0 ? ['honor', 'kinship'] : ['knowledge'],
      cultureCount: 1 + (i % 3),
      factionCount: i % 4,
      technology: 'modest',
      disposition: ['guarded', 'open', 'reserved'][i % 3] ?? 'reserved',
      posture: 'balanced',
      knowsNt9: i % 3 === 2,
      systemsHeld: 1 + (i % 3),
      sectorsHeld: i % 3 === 2 ? 2 : 0,
      exiled: archetype === 'penal-colony',
      exilerName: archetype === 'penal-colony' ? 'Krathun' : '',
    })),
    {
      name: 'N'.repeat(40),
      homeWorldName: 'H'.repeat(40),
      founderName: 'F'.repeat(40),
      archetypeLabel: 'A'.repeat(24),
      archetype: oneOf(ARCHETYPE_KEYS, 'penalColony'),
      type: oneOf(TYPE_KEYS, 'interstellarPower'),
      government: 'G'.repeat(24),
      values: ['V'.repeat(24), 'W'.repeat(24), 'X'.repeat(24)],
      cultureCount: 9,
      factionCount: 9,
      technology: 'T'.repeat(24),
      disposition: 'D'.repeat(24),
      posture: 'P'.repeat(24),
      knowsNt9: true,
      systemsHeld: 99,
      sectorsHeld: 9,
      exiled: true,
      exilerName: 'E'.repeat(40),
    },
  ],
});
export type EnclaveProfileFacts = z.infer<typeof enclaveProfile.facts>;

/** Bands for traits a profile names in words. */
const band = (n: number, words: readonly string[]) =>
  words[Math.min(words.length - 1, Math.floor((n / 100) * words.length))] ?? '';

/** An Enclave profile's facts. Names come from the writing layer (native names, species names). */
export function enclaveProfileFacts(
  enclave: Enclave,
  names: {
    readonly name: string;
    readonly homeWorldName: string;
    readonly founderName: string;
    /** The exiler's name for a Penal Colony whose exiler lives, else ''. */
    readonly exilerName: string;
  },
  held: { readonly systems: number; readonly sectors: number },
): EnclaveProfileFacts {
  const c = enclave.civilization;
  const typeKey =
    c.type === 'pre-spacefaring'
      ? 'preSpacefaring'
      : c.type === 'local-spacefarer'
        ? 'localSpacefarer'
        : 'interstellarPower';
  const values = [...new Set(enclave.cultures.flatMap((x) => x.values))].slice(0, 3);
  return {
    name: names.name,
    homeWorldName: names.homeWorldName,
    founderName: names.founderName,
    archetypeLabel: ARCHETYPE_LABELS[c.archetype],
    archetype: oneOf(ARCHETYPE_KEYS, ARCHETYPE_FACT_KEYS[c.archetype]),
    type: oneOf(TYPE_KEYS, typeKey),
    government: GOVERNMENT_WORDS[c.government] ?? c.government,
    values: values.length > 0 ? values : ['survival'],
    cultureCount: Math.min(9, Math.max(1, enclave.cultures.length)),
    factionCount: Math.min(9, enclave.factions.length),
    technology: band(c.technologyLevel, ['early', 'modest', 'advanced', 'high']),
    disposition: band(c.diplomaticDisposition, [
      'hostile',
      'guarded',
      'reserved',
      'open',
      'welcoming',
    ]),
    posture: c.combat.posture,
    knowsNt9: c.nutrilliumKnowledge === 'nt-8-and-nt-9',
    systemsHeld: Math.min(99, Math.max(1, held.systems)),
    sectorsHeld: Math.min(9, held.sectors),
    exiled: c.archetype === 'penal-colony',
    exilerName: names.exilerName,
  };
}

// ---------------------------------------------------------------------------------------------
// Species description

const HABITAT_KEYS = ['land', 'water', 'air', 'underground', 'space'] as const;

const CHEMISTRY_WORDS: Readonly<Record<Biochemistry, string>> = {
  'carbon-water': 'carbon and water',
  'carbon-ammonia': 'carbon and ammonia',
  'carbon-methane': 'carbon and methane',
  silicon: 'silicon',
  synthetic: 'machine parts',
  energy: 'pure energy',
};

export const speciesDescription = defineTextType({
  id: 'species-description',
  tier: 'description',
  delivery: 'long',
  maxLength: 1_200,
  facts: z.strictObject({
    commonName: name,
    scientificName: name,
    worldName: name,
    habitat: flagsOf(HABITAT_KEYS),
    chemistry: word,
    role: word,
    group: word,
    solitary: z.boolean(),
    gravityG: z.number().min(0).max(99),
    temperatureKelvin: z.number().int().min(0).max(9_999),
    heavyGravity: z.boolean(),
    lowGravity: z.boolean(),
    cold: z.boolean(),
    hot: z.boolean(),
    irradiated: z.boolean(),
    lengthMeters: z.number().min(0).max(9_999),
    massKg: z.number().min(0).max(999_999_999),
    massless: z.boolean(),
    infrared: z.boolean(),
    ultraviolet: z.boolean(),
    radiationSense: z.boolean(),
    senses: z.array(word).min(1).max(4),
    sapient: z.boolean(),
    hostile: z.boolean(),
    friendly: z.boolean(),
    threat: word,
    edible: z.boolean(),
  }),
  examples: [
    {
      commonName: 'squat grazer',
      scientificName: 'Velorax gravis',
      worldName: 'Keth IV',
      habitat: oneOf(HABITAT_KEYS, 'land'),
      chemistry: 'carbon and water',
      role: 'grazer',
      group: 'herds',
      solitary: false,
      gravityG: 1.8,
      temperatureKelvin: 288,
      heavyGravity: true,
      lowGravity: false,
      cold: false,
      hot: false,
      irradiated: false,
      lengthMeters: 1.2,
      massKg: 340,
      massless: false,
      infrared: false,
      ultraviolet: false,
      radiationSense: false,
      senses: ['sight', 'hearing'],
      sapient: false,
      hostile: false,
      friendly: false,
      threat: 'low',
      edible: true,
    },
    {
      commonName: 'frost stalker',
      scientificName: 'Thrakon glacialis',
      worldName: 'Oru',
      habitat: oneOf(HABITAT_KEYS, 'land'),
      chemistry: 'carbon and ammonia',
      role: 'predator',
      group: 'packs',
      solitary: false,
      gravityG: 0.5,
      temperatureKelvin: 190,
      heavyGravity: false,
      lowGravity: true,
      cold: true,
      hot: false,
      irradiated: true,
      lengthMeters: 3.4,
      massKg: 210,
      massless: false,
      infrared: true,
      ultraviolet: false,
      radiationSense: true,
      senses: ['infrared sight', 'radiation', 'smell and taste'],
      sapient: false,
      hostile: true,
      friendly: false,
      threat: 'high',
      edible: false,
    },
    {
      commonName: 'glimmer wisp',
      scientificName: 'Ithera lucens',
      worldName: 'Sarn II b',
      habitat: oneOf(HABITAT_KEYS, 'space'),
      chemistry: 'pure energy',
      role: 'producer',
      group: 'swarms',
      solitary: false,
      gravityG: 0,
      temperatureKelvin: 90,
      heavyGravity: false,
      lowGravity: true,
      cold: true,
      hot: false,
      irradiated: true,
      lengthMeters: 0,
      massKg: 0,
      massless: true,
      infrared: false,
      ultraviolet: true,
      radiationSense: true,
      senses: ['radiation', 'electric fields'],
      sapient: false,
      hostile: false,
      friendly: true,
      threat: 'low',
      edible: false,
    },
    {
      commonName: 'common roamer',
      scientificName: 'Corvane sapiens',
      worldName: 'Aelu',
      habitat: oneOf(HABITAT_KEYS, 'land'),
      chemistry: 'carbon and water',
      role: 'omnivore',
      group: 'networks',
      solitary: false,
      gravityG: 1,
      temperatureKelvin: 295,
      heavyGravity: false,
      lowGravity: false,
      cold: false,
      hot: false,
      irradiated: false,
      lengthMeters: 1.7,
      massKg: 70,
      massless: false,
      infrared: false,
      ultraviolet: false,
      radiationSense: false,
      senses: ['sight', 'hearing'],
      sapient: true,
      hostile: false,
      friendly: false,
      threat: 'moderate',
      edible: false,
    },
    {
      commonName: 'C'.repeat(40),
      scientificName: 'S'.repeat(40),
      worldName: 'W'.repeat(40),
      habitat: oneOf(HABITAT_KEYS, 'underground'),
      chemistry: 'X'.repeat(24),
      role: 'R'.repeat(24),
      group: 'G'.repeat(24),
      solitary: false,
      gravityG: 99,
      temperatureKelvin: 9_999,
      heavyGravity: true,
      lowGravity: false,
      cold: false,
      hot: true,
      irradiated: true,
      lengthMeters: 9_999,
      massKg: 999_999_999,
      massless: false,
      infrared: true,
      ultraviolet: true,
      radiationSense: true,
      senses: ['A'.repeat(24), 'B'.repeat(24), 'C'.repeat(24), 'D'.repeat(24)],
      sapient: false,
      hostile: true,
      friendly: false,
      threat: 'T'.repeat(24),
      edible: true,
    },
  ],
});
export type SpeciesDescriptionFacts = z.infer<typeof speciesDescription.facts>;

const round1 = (n: number) => Math.round(n * 10) / 10;

const SENSE_WORDS: Readonly<Record<Species['body']['senses'][number], string>> = {
  sight: 'sight',
  infrared: 'infrared sight',
  ultraviolet: 'ultraviolet sight',
  hearing: 'hearing',
  echolocation: 'echolocation',
  chemical: 'smell and taste',
  pressure: 'pressure',
  electric: 'electric fields',
  magnetic: 'magnetic fields',
  radiation: 'radiation',
};

const GROUP_WORDS: Readonly<Record<Species['behavior']['groupStructure'], string>> = {
  solitary: 'solitude',
  pair: 'pairs',
  pack: 'packs',
  herd: 'herds',
  swarm: 'swarms',
  hive: 'hives',
  network: 'networks',
};

/** A species description's facts: its names (from the writing layer), body and home world. */
export function speciesDescriptionFacts(
  species: Species,
  home: LifeConditions,
  names: {
    readonly commonName: string;
    readonly scientificName: string;
    readonly worldName: string;
  },
): SpeciesDescriptionFacts {
  const u = species.unclassified;
  const raw = species.body.senses;
  const senses = raw.length > 0 ? raw.slice(0, 4).map((x) => SENSE_WORDS[x]) : ['touch'];
  const group = species.behavior.groupStructure;
  return {
    ...names,
    habitat: oneOf(HABITAT_KEYS, species.habitat),
    chemistry: CHEMISTRY_WORDS[species.biochemistry],
    role: species.metabolism.trophicRole,
    group: GROUP_WORDS[group],
    solitary: group === 'solitary',
    gravityG: Math.min(99, round1(home.gravity)),
    temperatureKelvin: Math.min(9_999, Math.round(home.temperature)),
    heavyGravity: home.gravity >= 1.4,
    lowGravity: home.gravity <= 0.6,
    cold: home.temperature <= 240,
    hot: home.temperature >= 320,
    irradiated: home.radiation >= 4,
    lengthMeters: Math.min(9_999, round1(species.body.lengthMeters ?? 0)),
    massKg: Math.min(999_999_999, Math.round(species.body.massKg ?? 0)),
    massless: !species.body.massKg || species.body.lengthMeters === null,
    infrared: raw.includes('infrared'),
    ultraviolet: raw.includes('ultraviolet'),
    radiationSense: raw.includes('radiation'),
    senses,
    sapient: u === null,
    hostile: u?.disposition === 'hostile',
    friendly: u?.disposition === 'friendly',
    threat: band(u?.threat ?? 0, ['low', 'moderate', 'high', 'extreme']),
    edible: species.harvest.edible,
  };
}
