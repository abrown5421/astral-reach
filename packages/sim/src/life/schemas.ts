// The life model (AR-0081, 0032, 0095 L3): Zod schemas for the six layers of life. These schemas
// are the definition; docs/lore/world/life-model-sketch.md is reference only.
//
// Non-intelligent life: Organism, Species, Population. Intelligent life (an Enclave): Culture,
// Civilization, Faction. Generated life is never stored (architecture rule 6): these describe what
// the seed produces, so there are no created/updated/generated timestamps. Species never hold head
// counts; Populations do (principle 4). There is no single intelligence score: sapience comes from
// the cognitive traits (principle 2). The sketch's overlapping fields are merged: one adaptability,
// one cooperation, one diplomatic disposition, one technology level, and individualism vs.
// collectivism as one collectivism scale.
//
// Keep the list lean: adding a trait later is cheap, removing one that text uses is not.

import { z } from 'zod';
import {
  amount,
  descriptive,
  mechanical,
  numericRange,
  percent,
  probability,
  reference,
} from './traits.js';

const id = () => z.string().min(1);

// ---------------------------------------------------------------------------------------------
// Shared vocabularies

/** How Unclassified Life behaves toward others (0032). */
export const DISPOSITIONS = ['hostile', 'neutral', 'friendly'] as const;
export type Disposition = (typeof DISPOSITIONS)[number];

/** The three Enclave types (0032). */
export const ENCLAVE_TYPES = ['pre-spacefaring', 'local-spacefarer', 'interstellar-power'] as const;
export type EnclaveType = (typeof ENCLAVE_TYPES)[number];

/** The sixteen Enclave Archetypes to start (0095 L2). Their data comes with AR-0086. */
export const ENCLAVE_ARCHETYPES = [
  'hive-collective',
  'merchant-houses',
  'theocracy',
  'warrior-caste',
  'scholar-council',
  'nomad-fleets',
  'machine-collective',
  'isolationists',
  'agrarian-commune',
  'federation',
  'oligarchy',
  'mystic-wanderers',
  'syndicate',
  'penal-colony',
  'scavenger-clans',
  'symbiotic-biosphere',
] as const;
export type EnclaveArchetype = (typeof ENCLAVE_ARCHETYPES)[number];

/** What Nutrillium an Enclave type knows (0032): none, NT-8 at minimum, or NT-8 and NT-9. */
export const NUTRILLIUM_KNOWLEDGE = ['none', 'nt-8', 'nt-8-and-nt-9'] as const;
export type NutrilliumKnowledge = (typeof NUTRILLIUM_KNOWLEDGE)[number];

/**
 * The chemistry a species is built on (principle 1). Only carbon-and-water life shares enough
 * biochemistry with humans to be eaten or to carry disease to them; synthetic and energy-based life
 * isn't biochemical at all.
 */
export const BIOCHEMISTRIES = [
  'carbon-water',
  'carbon-ammonia',
  'carbon-methane',
  'silicon',
  'synthetic',
  'energy',
] as const;
export type Biochemistry = (typeof BIOCHEMISTRIES)[number];

/**
 * How a species is organized as a living thing: one organism per body, many fused bodies, many
 * bodies sharing one mind (a hive), or one organism spread with no center.
 */
export const LIFE_FORMS = ['individual', 'colonial', 'collective', 'distributed'] as const;
export type LifeForm = (typeof LIFE_FORMS)[number];

/** Where a species lives: which regions, layers or open space its populations can hold. */
export const HABITATS = ['land', 'water', 'air', 'underground', 'space'] as const;
export type Habitat = (typeof HABITATS)[number];

/** A species' place in the food chain (AR-0084). */
export const TROPHIC_ROLES = ['producer', 'grazer', 'omnivore', 'predator', 'scavenger'] as const;
export type TrophicRole = (typeof TROPHIC_ROLES)[number];

export const BODY_PLANS = [
  'bipedal',
  'quadrupedal',
  'multipedal',
  'radial',
  'serpentine',
  'finned',
  'winged',
  'amorphous',
  'sessile',
  'formless',
] as const;
export const LOCOMOTION = [
  'walking',
  'crawling',
  'burrowing',
  'swimming',
  'flying',
  'floating',
  'drifting',
  'rooted',
] as const;
export const SENSES = [
  'sight',
  'infrared',
  'ultraviolet',
  'hearing',
  'echolocation',
  'chemical',
  'pressure',
  'electric',
  'magnetic',
  'radiation',
] as const;
export const ENERGY_SOURCES = [
  'photosynthesis',
  'chemosynthesis',
  'consumption',
  'radiation',
  'geothermal',
  'electrical',
] as const;
export const REPRODUCTION = [
  'sexual',
  'asexual',
  'spores',
  'budding',
  'fission',
  'assembly',
] as const;
export const GROUP_STRUCTURES = [
  'solitary',
  'pair',
  'pack',
  'herd',
  'swarm',
  'hive',
  'network',
] as const;
export const COMMUNICATION = [
  'vocal',
  'chemical',
  'visual',
  'gestural',
  'electromagnetic',
  'vibration',
  'digital',
] as const;

/** Combat posture (0059 88g). */
export const POSTURES = ['aggressive', 'balanced', 'defensive', 'evasive'] as const;
export type Posture = (typeof POSTURES)[number];

export const GOVERNMENTS = [
  'assembly',
  'council',
  'monarchy',
  'oligarchy',
  'dictatorship',
  'technocracy',
  'theocracy',
  'corporate',
  'clan',
  'collective',
  'hive',
] as const;

export const CULTURAL_VALUES = [
  'honor',
  'knowledge',
  'faith',
  'trade',
  'harmony',
  'strength',
  'tradition',
  'freedom',
  'order',
  'survival',
  'journey',
  'kinship',
] as const;

/** Kinds of Faction (layer 6, 0032). */
export const FACTION_KINDS = [
  'guild',
  'rebel-cell',
  'corporation',
  'religious-order',
  'political-party',
  'military-order',
] as const;
export type FactionKind = (typeof FACTION_KINDS)[number];

// ---------------------------------------------------------------------------------------------
// Layer 1: Organism

/** One individual of a species, such as a hunted animal or a captured sample. */
export const OrganismSchema = z.strictObject({
  speciesId: reference(id(), 'The species it belongs to.'),
  massKg: mechanical(
    amount(),
    'Hunting yield and capture difficulty; a share of the species mass.',
    'kg',
  ),
  healthPercent: mechanical(percent(), 'How hurt it is: combat and capture.', 'percent'),
  ageGameYears: descriptive(amount(), 'Young, adult or old in its description.', 'gameYears'),
});
export type Organism = z.infer<typeof OrganismSchema>;

// ---------------------------------------------------------------------------------------------
// Layer 2: Species

const ToleranceSchema = z.strictObject({
  temperatureKelvin: mechanical(
    numericRange(),
    'Regions and worlds its populations can live in.',
    'kelvin',
  ),
  gravityG: mechanical(numericRange(), 'Worlds it can live on.', 'g'),
  pressureBar: mechanical(numericRange(), 'Atmospheres it can live in.', 'bar'),
  radiationEarthRadiation: mechanical(
    numericRange(),
    'Radiation it survives, Earth = 1.',
    'earthRadiation',
  ),
});

const BodySchema = z.strictObject({
  plan: descriptive(z.enum(BODY_PLANS), 'Its shape, explained by its world.'),
  massKg: mechanical(
    amount().nullable(),
    'Typical adult mass: hunting yield and threat. None for energy-based or distributed life.',
    'kg',
  ),
  lengthMeters: descriptive(
    amount().nullable(),
    'Typical adult size; none where size means nothing.',
    'meters',
  ),
  locomotion: descriptive(z.array(z.enum(LOCOMOTION)).min(1), 'How it moves.'),
  senses: descriptive(z.array(z.enum(SENSES)).min(1), 'How it perceives.'),
  strength: mechanical(percent(), 'Combat and threat.', 'percent'),
  durability: mechanical(percent(), 'Combat and capture.', 'percent'),
  speed: mechanical(percent(), 'Escape, pursuit and combat.', 'percent'),
});

const MetabolismSchema = z.strictObject({
  trophicRole: mechanical(z.enum(TROPHIC_ROLES), 'Its place in the food chain (AR-0084).'),
  energySource: descriptive(z.enum(ENERGY_SOURCES), 'What it lives on.'),
});

const LifecycleSchema = z.strictObject({
  lifespanGameYears: descriptive(numericRange(), 'How long it lives.', 'gameYears'),
  reproduction: descriptive(z.enum(REPRODUCTION), 'How it reproduces.'),
  reproductionRate: mechanical(
    percent(),
    'How fast its populations regrow after hunting.',
    'percent',
  ),
});

/** The cognitive traits sapience is computed from (principle 2): no single intelligence score. */
const CognitionSchema = z.strictObject({
  individualIntelligence: mechanical(percent(), 'Sapience: one mind’s reasoning.', 'percent'),
  collectiveIntelligence: mechanical(
    percent(),
    'Sapience: what the group thinks together; high in hives with simple members.',
    'percent',
  ),
  selfAwareness: mechanical(percent(), 'Sapience.', 'percent'),
  abstractThought: mechanical(percent(), 'Sapience.', 'percent'),
  toolUse: mechanical(percent(), 'Sapience and an Enclave’s technology.', 'percent'),
  languageComplexity: mechanical(percent(), 'Sapience and first contact.', 'percent'),
  communication: descriptive(z.array(z.enum(COMMUNICATION)).min(1), 'How it communicates.'),
});

/** Behavioral tendencies of the species, not of individuals. */
const BehaviorSchema = z.strictObject({
  aggression: mechanical(percent(), 'Disposition and threat.', 'percent'),
  territoriality: mechanical(percent(), 'Threat to anyone settling its range.', 'percent'),
  cooperation: mechanical(
    percent(),
    'Group behavior; for Enclaves, culture and cohesion.',
    'percent',
  ),
  adaptability: mechanical(percent(), 'How widely its populations spread.', 'percent'),
  curiosity: descriptive(percent(), 'Whether it approaches or avoids visitors.', 'percent'),
  groupStructure: descriptive(z.enum(GROUP_STRUCTURES), 'How it lives together.'),
});

/** What a non-sapient species means to a Commander: Unclassified Life (0032). */
const UnclassifiedSchema = z.strictObject({
  disposition: mechanical(z.enum(DISPOSITIONS), 'Attacks on sight, when provoked, or never.'),
  threat: mechanical(percent(), 'How dangerous an encounter is.', 'percent'),
});

/** Food and medicine inputs (E16). */
const HarvestSchema = z.strictObject({
  huntable: mechanical(z.boolean(), 'Whether it can be hunted.'),
  edible: mechanical(z.boolean(), 'Whether people can eat it.'),
  nutrition: mechanical(percent(), 'Food value against standard rations.', 'percent'),
  diseaseRisk: mechanical(
    probability(),
    'Odds that eating or handling it spreads disease.',
    'probability',
  ),
});

/** Genetics inputs (E32, 0063): revealed by sequencing. */
const GenomeSchema = z.strictObject({
  complexity: mechanical(percent(), 'Sequencing time.', 'percent'),
  stabilityBudget: mechanical(percent(), 'The Stability Budget it brings to a hybrid.', 'percent'),
  nutrilliumAffinity: mechanical(
    percent(),
    "How deeply Nutrillium runs in its biology: a hybrid's ore yield (E32); 0 unless bonded.",
    'percent',
  ),
});

export const SpeciesSchema = z.strictObject({
  id: reference(id(), 'The species ID.'),
  homeBodyId: reference(id(), 'The body it evolved on.'),
  biochemistry: mechanical(
    z.enum(BIOCHEMISTRIES),
    'Edibility, disease and genetic similarity to other life.',
  ),
  form: mechanical(z.enum(LIFE_FORMS), 'Sapience (hives) and how it fights (scatter or hold).'),
  habitat: mechanical(z.enum(HABITATS), 'Which regions, layers or open space it lives in.'),
  tolerance: ToleranceSchema,
  body: BodySchema,
  metabolism: MetabolismSchema,
  lifecycle: LifecycleSchema,
  cognition: CognitionSchema,
  behavior: BehaviorSchema,
  /** Unclassified Life only; null for a sapient species (an Enclave's people). */
  unclassified: UnclassifiedSchema.nullable(),
  harvest: HarvestSchema,
  nutrilliumBonded: mechanical(
    z.boolean(),
    'A Nutrillium-Bonded Species (0064): the rare ingredient of a Nutrillium hybrid.',
  ),
  genome: GenomeSchema,
});
export type Species = z.infer<typeof SpeciesSchema>;

// ---------------------------------------------------------------------------------------------
// Layer 3: Population

/** Where a population lives: a region, a giant's Atmosphere Layer, or a whole belt or ring. */
export const PopulationPlaceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('region'), regionId: id() }),
  z.strictObject({ kind: z.literal('layer'), layerId: id() }),
  z.strictObject({ kind: z.literal('body') }),
]);
export type PopulationPlace = z.infer<typeof PopulationPlaceSchema>;

/** A seeded baseline group of one species in one place. Changes from play are stored separately. */
export const PopulationSchema = z.strictObject({
  id: reference(id(), 'The population ID.'),
  speciesId: reference(id(), 'The species.'),
  bodyId: reference(id(), 'The body it lives on or around.'),
  place: reference(PopulationPlaceSchema, 'The region, layer or belt it holds.'),
  baselineCount: mechanical(
    z.number().int().nonnegative(),
    'Its size before play: hunting, threat and food.',
    'count',
  ),
  territory: mechanical(percent(), 'How much of its place it holds.', 'percent'),
  preyIds: reference(z.array(id()), 'The species it eats in this place (AR-0084).'),
});
export type Population = z.infer<typeof PopulationSchema>;

// ---------------------------------------------------------------------------------------------
// Layer 4: Culture

export const CultureSchema = z.strictObject({
  id: reference(id(), 'The culture ID.'),
  speciesIds: reference(z.array(id()).min(1), 'The species that share it.'),
  values: descriptive(z.array(z.enum(CULTURAL_VALUES)).min(1).max(3), 'What it holds dear.'),
  collectivism: mechanical(
    percent(),
    'Individual (0) to collective (100): cohesion, since an individualistic people fractures (0059 88o).',
    'percent',
  ),
  discipline: mechanical(percent(), 'Cohesion: a disciplined people holds together.', 'percent'),
  religiosity: mechanical(percent(), 'Reactions to faith-driven acts and Theocracy.', 'percent'),
  nonInterference: mechanical(z.boolean(), 'Disapproves of uplift (0085 61d).'),
  share: mechanical(percent(), 'Its share of the Enclave’s people.', 'percent'),
});
export type Culture = z.infer<typeof CultureSchema>;

// ---------------------------------------------------------------------------------------------
// Layer 5: Civilization

/** Combat character (0059 88o): cohesion and standing doctrine (88g). */
const CombatCharacterSchema = z.strictObject({
  cohesion: mechanical(percent(), 'How long its forces hold under pressure.', 'percent'),
  posture: mechanical(z.enum(POSTURES), 'Standing doctrine posture.'),
  retreatThreshold: mechanical(percent(), 'Cohesion at which its forces fall back.', 'percent'),
  acceptsSurrender: mechanical(z.boolean(), 'Whether it takes surrenders.'),
});

export const CivilizationSchema = z.strictObject({
  type: mechanical(
    z.enum(ENCLAVE_TYPES),
    'Pre-spacefaring, Local Spacefarer or Interstellar Power.',
  ),
  archetype: mechanical(z.enum(ENCLAVE_ARCHETYPES), 'The template its traits were rolled from.'),
  homeSystemId: reference(id(), 'Its home system.'),
  homeBodyId: reference(id(), 'Its home body.'),
  speciesIds: reference(z.array(id()).min(1), 'Its member species; the first is the founder.'),
  government: descriptive(z.enum(GOVERNMENTS), 'How it is ruled.'),
  technologyLevel: mechanical(percent(), 'Uplift readiness, trade goods and forces.', 'percent'),
  nutrilliumKnowledge: mechanical(z.enum(NUTRILLIUM_KNOWLEDGE), 'What Nutrillium it knows.'),
  stability: mechanical(
    percent(),
    'Readiness, Cultural Shock and splits in its history.',
    'percent',
  ),
  diplomaticDisposition: mechanical(
    percent(),
    'Hostile (0) to welcoming (100) toward outsiders.',
    'percent',
  ),
  expansionism: mechanical(percent(), 'How fast its territory grows in its history.', 'percent'),
  ariOpinion: mechanical(percent(), 'Its opinion of A.R.I., hatred (0) to love (100).', 'percent'),
  upliftView: mechanical(
    percent(),
    'Its View of Uplift: disapproving (0) to approving (100).',
    'percent',
  ),
  exilerId: reference(
    id().nullable(),
    "A Penal Colony's exiler: a living Enclave's ID or `vanished-<id>` for one that is gone; null otherwise.",
  ),
  combat: CombatCharacterSchema,
});
export type Civilization = z.infer<typeof CivilizationSchema>;

// ---------------------------------------------------------------------------------------------
// Layer 6: Faction

export const FactionSchema = z.strictObject({
  id: reference(id(), 'The faction ID.'),
  civilizationIds: reference(
    z.array(id()).min(1),
    'The Enclaves it works inside; it can reach across several.',
  ),
  kind: mechanical(z.enum(FACTION_KINDS), 'What it wants and how it acts in diplomacy.'),
  influence: mechanical(percent(), 'Its weight inside its civilization.', 'percent'),
  loyalty: mechanical(
    percent(),
    'Loyalty to its civilization: low means splits and rebellion.',
    'percent',
  ),
});
export type Faction = z.infer<typeof FactionSchema>;

// ---------------------------------------------------------------------------------------------
// An Enclave: intelligent life organized in layers 4–6.

export const EnclaveSchema = z.strictObject({
  id: reference(id(), 'The Enclave ID.'),
  civilization: CivilizationSchema,
  cultures: z.array(CultureSchema).min(1),
  factions: z.array(FactionSchema),
});
export type Enclave = z.infer<typeof EnclaveSchema>;

/** The life schemas by layer, for the tag-completeness test and documentation. */
export const LIFE_LAYERS = {
  organism: OrganismSchema,
  species: SpeciesSchema,
  population: PopulationSchema,
  culture: CultureSchema,
  civilization: CivilizationSchema,
  faction: FactionSchema,
} as const;
