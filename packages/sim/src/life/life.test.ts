import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  BIOCHEMISTRIES,
  DISPOSITIONS,
  ENCLAVE_ARCHETYPES,
  ENCLAVE_TYPES,
  EnclaveSchema,
  LIFE_FORMS,
  LIFE_LAYERS,
  OrganismSchema,
  PopulationSchema,
  SpeciesSchema,
  type Enclave,
  type Organism,
  type Population,
  type Species,
} from './schemas.js';
import { lifeTraits, TRAIT_UNITS, type TraitTag } from './traits.js';

/** One leaf of a life schema: a tagged trait or reference, or an untagged field (a failure). */
interface Leaf {
  readonly path: string;
  readonly key: string;
  readonly schema: z.ZodType;
  readonly tag: TraitTag | undefined;
}

/** Strips optional, nullable and array wrappers. */
function unwrap(schema: z.ZodType): z.ZodType {
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return unwrap(schema.unwrap() as z.ZodType);
  }
  if (schema instanceof z.ZodArray) return unwrap(schema.element as z.ZodType);
  return schema;
}

/** Every leaf of an object schema. Untagged objects are groups and are walked into. */
function leaves(schema: z.ZodType, path: string): Leaf[] {
  const object = unwrap(schema);
  if (!(object instanceof z.ZodObject)) return [];
  return Object.entries(object.shape as Record<string, z.ZodType>).flatMap(([key, field]) => {
    const tag = lifeTraits.get(field) ?? lifeTraits.get(unwrap(field));
    const inner = unwrap(field);
    if (!tag && inner instanceof z.ZodObject) return leaves(inner, `${path}.${key}`);
    return [{ path: `${path}.${key}`, key, schema: field, tag }];
  });
}

const ALL = Object.entries(LIFE_LAYERS).flatMap(([layer, schema]) => leaves(schema, layer));

const SPECIES: Species = {
  id: 'b3:sp1',
  homeBodyId: 'b3',
  biochemistry: 'carbon-water',
  form: 'individual',
  habitat: 'land',
  tolerance: {
    temperatureKelvin: { min: 250, max: 310 },
    gravityG: { min: 0.6, max: 1.8 },
    pressureBar: { min: 0.5, max: 3 },
    radiationEarthRadiation: { min: 0, max: 4 },
  },
  body: {
    plan: 'multipedal',
    massKg: 140,
    lengthMeters: 2.4,
    locomotion: ['walking'],
    senses: ['sight', 'chemical'],
    strength: 70,
    durability: 55,
    speed: 40,
  },
  metabolism: { trophicRole: 'predator', energySource: 'consumption' },
  lifecycle: {
    lifespanGameYears: { min: 20, max: 35 },
    reproduction: 'sexual',
    reproductionRate: 30,
  },
  cognition: {
    individualIntelligence: 20,
    collectiveIntelligence: 15,
    selfAwareness: 10,
    abstractThought: 5,
    toolUse: 5,
    languageComplexity: 10,
    communication: ['vocal'],
  },
  behavior: {
    aggression: 80,
    territoriality: 70,
    cooperation: 40,
    adaptability: 50,
    curiosity: 30,
    groupStructure: 'pack',
  },
  unclassified: { disposition: 'hostile', threat: 65 },
  harvest: { huntable: true, edible: true, nutrition: 60, diseaseRisk: 0.05 },
  nutrilliumBonded: false,
  genome: { complexity: 45, stabilityBudget: 60, nutrilliumAffinity: 0 },
};

const ORGANISM: Organism = {
  speciesId: 'b3:sp1',
  massKg: 131,
  healthPercent: 100,
  ageGameYears: 8,
};

const POPULATION: Population = {
  id: 'b3:p1',
  speciesId: 'b3:sp1',
  bodyId: 'b3',
  place: { kind: 'region', regionId: 'r2' },
  baselineCount: 1200,
  territory: 35,
  preyIds: ['b3:sp4'],
};

const ENCLAVE: Enclave = {
  id: 'e1',
  civilization: {
    type: 'local-spacefarer',
    archetype: 'merchant-houses',
    homeSystemId: 's-1-2:3-4:0',
    homeBodyId: 'b2',
    speciesIds: ['b2:sp1'],
    government: 'oligarchy',
    technologyLevel: 62,
    nutrilliumKnowledge: 'nt-8',
    stability: 70,
    diplomaticDisposition: 75,
    expansionism: 40,
    ariOpinion: 20,
    upliftView: 55,
    exilerId: null,
    combat: { cohesion: 50, posture: 'balanced', retreatThreshold: 30, acceptsSurrender: true },
  },
  cultures: [
    {
      id: 'e1:c1',
      speciesIds: ['b2:sp1'],
      values: ['trade', 'kinship'],
      collectivism: 35,
      discipline: 55,
      religiosity: 20,
      nonInterference: false,
      share: 100,
    },
  ],
  factions: [{ id: 'e1:f1', civilizationIds: ['e1'], kind: 'guild', influence: 60, loyalty: 80 }],
};

describe('life trait model (AR-0081)', () => {
  it('validates sample data for every layer', () => {
    expect(OrganismSchema.parse(ORGANISM)).toEqual(ORGANISM);
    expect(SpeciesSchema.parse(SPECIES)).toEqual(SPECIES);
    expect(PopulationSchema.parse(POPULATION)).toEqual(POPULATION);
    expect(EnclaveSchema.parse(ENCLAVE)).toEqual(ENCLAVE);
    // A sapient species is no UL; distributed energy life has no mass or size.
    const exotic: Species = {
      ...SPECIES,
      biochemistry: 'energy',
      form: 'distributed',
      habitat: 'space',
      body: { ...SPECIES.body, plan: 'formless', massKg: null, lengthMeters: null },
      unclassified: null,
    };
    expect(SpeciesSchema.safeParse(exotic).success).toBe(true);
  });

  it('tags every trait mechanical or descriptive, and every ID as a reference', () => {
    const untagged = ALL.filter((l) => !l.tag).map((l) => l.path);
    expect(untagged).toEqual([]);
    expect(ALL.length).toBeGreaterThan(60);
    const references = ALL.filter((l) => l.tag?.use === 'reference').map((l) => l.key);
    expect(references.every((k) => k === 'id' || /Ids?$/.test(k) || k === 'place')).toBe(true);
    expect(ALL.every((l) => (l.tag?.note.length ?? 0) > 0)).toBe(true);
  });

  it('merges the sketch’s overlapping fields: every trait name is used once', () => {
    const names = ALL.filter((l) => l.tag?.use !== 'reference').map((l) => l.key);
    const repeated = names.filter((n, i) => names.indexOf(n) !== i);
    // Organisms and species both have a mass: the individual's and the typical adult's.
    expect(repeated).toEqual(['massKg']);
    for (const gone of ['individualism', 'cooperationLevel', 'intelligence', 'militaryStrength']) {
      expect(names).not.toContain(gone);
    }
    for (const merged of [
      'adaptability',
      'cooperation',
      'diplomaticDisposition',
      'technologyLevel',
    ]) {
      expect(names.filter((n) => n === merged)).toHaveLength(1);
    }
  });

  it('names units: dimensioned traits end with their unit, percentages and odds are bounded', () => {
    const problems: string[] = [];
    for (const leaf of ALL) {
      const unit = leaf.tag?.unit;
      const isNumber = unwrap(leaf.schema) instanceof z.ZodNumber;
      if (isNumber && !unit) problems.push(`${leaf.path}: a number without a unit`);
      if (unit && !leaf.key.endsWith(TRAIT_UNITS[unit])) {
        problems.push(`${leaf.path}: should end with ${TRAIT_UNITS[unit]}`);
      }
      if (unit === 'percent') {
        if (leaf.schema.safeParse(101).success || leaf.schema.safeParse(-1).success) {
          problems.push(`${leaf.path}: accepts values outside 0–100`);
        }
      }
      if (unit === 'probability' && leaf.schema.safeParse(1.5).success) {
        problems.push(`${leaf.path}: accepts odds above 1`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('keeps head counts out of species', () => {
    const speciesKeys = leaves(SpeciesSchema, 'species').map((l) => l.key);
    expect(speciesKeys.some((k) => /count|population/i.test(k))).toBe(false);
    expect(leaves(PopulationSchema, 'population').map((l) => l.key)).toContain('baselineCount');
  });

  it('allows life that is not human-shaped, and has no single intelligence score', () => {
    expect(BIOCHEMISTRIES).toEqual(expect.arrayContaining(['silicon', 'synthetic', 'energy']));
    expect(LIFE_FORMS).toEqual(expect.arrayContaining(['collective', 'distributed']));
    const cognition = leaves(SpeciesSchema, 'species').filter((l) =>
      l.path.startsWith('species.cognition.'),
    );
    expect(cognition.filter((l) => l.tag?.use === 'mechanical').length).toBeGreaterThanOrEqual(5);
  });

  it('carries the canon vocabularies', () => {
    expect(DISPOSITIONS).toEqual(['hostile', 'neutral', 'friendly']);
    expect(ENCLAVE_TYPES).toEqual(['pre-spacefaring', 'local-spacefarer', 'interstellar-power']);
    expect(ENCLAVE_ARCHETYPES).toHaveLength(16);
  });

  it('rejects bad data', () => {
    expect(
      SpeciesSchema.safeParse({
        ...SPECIES,
        tolerance: { ...SPECIES.tolerance, gravityG: { min: 2, max: 1 } },
      }).success,
    ).toBe(false);
    expect(SpeciesSchema.safeParse({ ...SPECIES, populationCount: 5 }).success).toBe(false);
    expect(EnclaveSchema.safeParse({ ...ENCLAVE, cultures: [] }).success).toBe(false);
  });
});
