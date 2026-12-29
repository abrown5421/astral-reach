# Life Model: TypeScript Sketch

Status: Draft. **Reference only, superseded.** The Zod schemas in `packages/sim/src/life/` are now the definition of the life model ([0095](../decisions/0095-life-generation.md) L3, AR-0081); this sketch is kept as history.
Concepts and review notes: [life-and-civilizations.md](life-and-civilizations.md)

The developer's original sketch of the Species, Population, and Civilization model, kept as written. When implemented, it becomes Zod schemas in `packages/sim` (see the CLAUDE.md architecture rules), and this file becomes history.

## 1. Foundational types

```ts
export type EntityId = string;

export type Percentage = number; // 0–100
export type Probability = number; // 0–1

export interface NumericRange {
  min: number;
  max: number;
}

export interface EnvironmentalTolerance {
  temperatureKelvin: NumericRange;
  gravityG: NumericRange;
  atmosphericPressureKPa: NumericRange;
  radiationMSvPerYear: NumericRange;
}

export type LifeStatus =
  | "extinct"
  | "dormant"
  | "endangered"
  | "stable"
  | "thriving";
```

## 2. Species

A species describes the characteristics of a lifeform, not its location or population.

```ts
export interface Species {
  id: EntityId;

  // Identity
  name: string;
  scientificName?: string;
  description: string;
  classification: SpeciesClassification;

  // Origins
  origin: SpeciesOrigin;

  // Biology
  biology: SpeciesBiology;

  // Physical characteristics
  physiology: SpeciesPhysiology;

  // Environmental compatibility
  environmentalTolerance: EnvironmentalTolerance;
  adaptations: SpeciesAdaptations;

  // Reproduction and lifecycle
  lifecycle: SpeciesLifecycle;

  // Cognition and intelligence
  cognition: SpeciesCognition;

  // Behavioral characteristics
  behavior: SpeciesBehavior;

  // Social characteristics
  socialStructure: SpeciesSocialStructure;

  // Technological potential
  technologicalPotential: TechnologicalPotential;

  // Procedural generation
  generation: GenerationMetadata;

  createdAt: string;
  updatedAt: string;
}

export interface GenerationMetadata {
  seed: number;
  generatorVersion: string;
  generatedAt: string;
}
```

### 2.1 Classification

`kingdom` is deliberately not a fixed list; generated life may not fit Earth's taxonomies.

```ts
export interface SpeciesClassification {
  domain: LifeDomain;
  kingdom?: string;
  taxonomy?: string[];

  intelligenceType:
    | "non-sentient"
    | "sentient"
    | "sapient"
    | "superintelligent"
    | "unknown";

  rarity:
    | "common"
    | "uncommon"
    | "rare"
    | "extremely-rare"
    | "unique";
}

export type LifeDomain =
  | "carbon-based"
  | "silicon-based"
  | "ammonia-based"
  | "methane-based"
  | "synthetic"
  | "energy-based"
  | "exotic"
  | "unknown";
```

### 2.2 Biology

Energy source and oxygen dependency are separate: a lifeform could consume organic matter without needing oxygen.

```ts
export interface SpeciesBiology {
  cellularStructure:
    | "unicellular"
    | "multicellular"
    | "colonial"
    | "non-cellular"
    | "synthetic"
    | "unknown";

  geneticStructure:
    | "dna"
    | "rna"
    | "alternative-organic"
    | "crystalline"
    | "synthetic"
    | "unknown";

  primarySolvent:
    | "water"
    | "ammonia"
    | "methane"
    | "sulfuric-acid"
    | "other"
    | "none";

  energySource:
    | "photosynthesis"
    | "chemosynthesis"
    | "consumption"
    | "radiation"
    | "geothermal"
    | "electrical"
    | "synthetic"
    | "other";

  oxygenDependency:
    | "aerobic"
    | "anaerobic"
    | "optional"
    | "toxic"
    | "none";

  metabolism: number; // Relative metabolic activity, 0–100
  biologicalComplexity: number; // 0–100
  regenerativeCapacity: number; // 0–100
  mutationRate: number; // Relative mutation rate
}
```

### 2.3 Physiology

Height and mass are optional: an energy-based or distributed organism might not have meaningful values.

```ts
export interface SpeciesPhysiology {
  bodyPlan:
    | "bipedal"
    | "quadrupedal"
    | "hexapodal"
    | "multipedal"
    | "aquatic"
    | "radial"
    | "serpentine"
    | "amorphous"
    | "colonial"
    | "distributed"
    | "synthetic"
    | "other";

  averageHeightCm?: number;
  averageMassKg?: number;

  locomotion: (
    | "walking"
    | "running"
    | "flying"
    | "swimming"
    | "crawling"
    | "burrowing"
    | "floating"
    | "stationary"
    | "other"
  )[];

  sensoryCapabilities: SensoryCapability[];

  physicalStrength: number; // 0–100
  physicalDurability: number; // 0–100
  mobility: number; // 0–100

  biologicalLifespanYears: NumericRange;
}

export type SensoryCapability =
  | "visible-light"
  | "infrared"
  | "ultraviolet"
  | "electromagnetic"
  | "acoustic"
  | "ultrasonic"
  | "chemical"
  | "pressure"
  | "thermal"
  | "magnetic"
  | "electrical"
  | "radiation"
  | "other";
```

### 2.4 Adaptations

Explain why a species thrives in particular environments; could feed environmental compatibility calculations (e.g. high radiation resistance suits an active star; low gravity tolerance struggles on a super-Earth).

```ts
export interface SpeciesAdaptations {
  coldResistance: number; // 0–100
  heatResistance: number; // 0–100
  radiationResistance: number; // 0–100
  pressureResistance: number; // 0–100
  gravityResistance: number; // 0–100
  toxicityResistance: number; // 0–100
  diseaseResistance: number; // 0–100

  aquaticAdaptation: number; // 0–100
  terrestrialAdaptation: number; // 0–100
  aerialAdaptation: number; // 0–100
  subterraneanAdaptation: number; // 0–100

  adaptability: number; // 0–100
}
```

### 2.5 Lifecycle and reproduction

Important later for population simulation and colonization.

```ts
export interface SpeciesLifecycle {
  reproductionMethod:
    | "sexual"
    | "asexual"
    | "spore"
    | "budding"
    | "fission"
    | "parthenogenesis"
    | "synthetic"
    | "other";

  reproductiveRate: number; // Relative reproductive capacity, 0–100

  maturityAgeYears: number;
  gestationPeriodDays?: number;
  averageOffspringCount: NumericRange;

  growthRate: number; // Relative population growth potential
  mortalityRate: number; // Relative baseline mortality
}
```

### 2.6 Cognition and intelligence

No single intelligence score decides whether a species can form a civilization: a hive may have low individual but extraordinary collective intelligence; a distributed species may have no individual consciousness at all.

```ts
export interface SpeciesCognition {
  intelligence: number; // 0–100
  reasoning: number; // 0–100
  memory: number; // 0–100
  creativity: number; // 0–100
  problemSolving: number; // 0–100
  selfAwareness: number; // 0–100

  communicationMethods: CommunicationMethod[];

  languageComplexity: number; // 0–100
  collectiveIntelligence: number; // 0–100

  consciousnessType:
    | "individual"
    | "collective"
    | "hive"
    | "distributed"
    | "artificial"
    | "unknown";
}

export type CommunicationMethod =
  | "vocal"
  | "chemical"
  | "visual"
  | "gestural"
  | "electromagnetic"
  | "telepathic"
  | "digital"
  | "other";
```

### 2.7 Behavior

Species-level behavioral tendencies, not individual personalities. Can drive AI-controlled populations and interactions with players.

```ts
export interface SpeciesBehavior {
  aggression: number; // 0–100
  curiosity: number; // 0–100
  cooperation: number; // 0–100
  territoriality: number; // 0–100
  adaptability: number; // 0–100
  sociability: number; // 0–100

  riskTolerance: number; // 0–100
  explorationDrive: number; // 0–100
  resourceCompetition: number; // 0–100
}
```

### 2.8 Social structure

The species' natural social tendencies, not the government of its civilization.

```ts
export interface SpeciesSocialStructure {
  organization:
    | "solitary"
    | "familial"
    | "tribal"
    | "communal"
    | "hierarchical"
    | "hive"
    | "collective"
    | "distributed"
    | "unknown";

  familyStructure:
    | "individual"
    | "pair-bonded"
    | "nuclear"
    | "extended"
    | "communal"
    | "not-applicable";

  leadership:
    | "individual"
    | "matriarchal"
    | "patriarchal"
    | "collective"
    | "hierarchical"
    | "none"
    | "unknown";

  socialCohesion: number; // 0–100
  cooperationLevel: number; // 0–100
  conflictTendency: number; // 0–100
}
```

### 2.9 Technological potential

Innate or evolved tendencies, not current achievements. A species might have exceptional bioengineering potential but limited mechanical engineering.

```ts
export interface TechnologicalPotential {
  toolUse: number; // 0–100
  manufacturing: number; // 0–100
  scientificReasoning: number; // 0–100
  engineering: number; // 0–100
  abstractThinking: number; // 0–100

  technologicalAptitude: number; // 0–100

  potentialSpecializations: (
    | "biology"
    | "physics"
    | "chemistry"
    | "engineering"
    | "computing"
    | "energy"
    | "materials"
    | "agriculture"
    | "astronomy"
    | "other"
  )[];
}
```

## 3. Population

Separate from Species because a species can exist in many places (native homeworld, domesticated elsewhere, colonies across systems).

```ts
export interface SpeciesPopulation {
  id: EntityId;
  speciesId: EntityId;

  location: {
    galaxyId: EntityId;
    sectorId: EntityId;
    systemId: EntityId;
    celestialBodyId?: EntityId;
    colonyId?: EntityId;
  };

  populationType:
    | "wild"
    | "domesticated"
    | "colonial"
    | "captive"
    | "synthetic";

  populationCount: number;

  growthRate: number;
  health: number; // 0–100
  geneticDiversity: number; // 0–100
  environmentalCompatibility: number; // 0–100

  status: LifeStatus;

  lastSimulatedAt: string;
}
```

## 4. Civilization

A collection of shared cultural, technological, historical, and social characteristics. Not necessarily a single empire or government.

```ts
export interface Civilization {
  id: EntityId;

  // Identity
  name: string;
  description: string;

  // Origins
  origin: CivilizationOrigin;

  // Members
  speciesIds: EntityId[];

  // Development
  development: CivilizationDevelopment;

  // Population
  population: CivilizationPopulation;

  // Government and society
  governance: CivilizationGovernance;
  culture: CivilizationCulture;

  // Technology
  technology: CivilizationTechnology;

  // Economy
  economy: CivilizationEconomy;

  // Expansion
  territory: CivilizationTerritory;

  // Diplomacy
  diplomacy: CivilizationDiplomacy;

  // Military
  military: CivilizationMilitary;

  // Procedural generation
  generation: GenerationMetadata;

  createdAt: string;
  updatedAt: string;
}
```

### 4.1 Origins

```ts
export interface CivilizationOrigin {
  foundingSpeciesIds: EntityId[];

  homeworldId?: EntityId;
  originSystemId: EntityId;

  foundedAt: number; // Game timestamp

  originType:
    | "natural"
    | "colonial"
    | "synthetic"
    | "uplifted"
    | "transformed"
    | "unknown";

  foundingCircumstances?: string;
}
```

### 4.2 Development

`stage` is a broad classification; the numeric values give finer control for generation and simulation.

```ts
export interface CivilizationDevelopment {
  stage:
    | "primitive"
    | "tribal"
    | "agricultural"
    | "industrial"
    | "atomic"
    | "information"
    | "spacefaring"
    | "interstellar"
    | "intersector"
    | "intergalactic";

  technologicalLevel: number;
  scientificDevelopment: number; // 0–100
  industrialDevelopment: number; // 0–100
  infrastructureDevelopment: number; // 0–100

  stability: number; // 0–100

  status:
    | "emerging"
    | "developing"
    | "established"
    | "advanced"
    | "declining"
    | "collapsed"
    | "extinct"
    | "dormant";
}
```

### 4.3 Population

```ts
export interface CivilizationPopulation {
  total: number;

  speciesDistribution: {
    speciesId: EntityId;
    population: number;
    percentage: number;
  }[];

  growthRate: number;
  averageLifeExpectancyYears: number;

  happiness: number; // 0–100
  socialStability: number; // 0–100
}
```

### 4.4 Governance

```ts
export interface CivilizationGovernance {
  governmentType:
    | "democracy"
    | "republic"
    | "monarchy"
    | "oligarchy"
    | "dictatorship"
    | "technocracy"
    | "theocracy"
    | "corporate"
    | "collective"
    | "hive"
    | "anarchy"
    | "other";

  centralization: number; // 0–100
  authoritarianism: number; // 0–100
  politicalStability: number; // 0–100

  leadershipStructure:
    | "individual"
    | "council"
    | "collective"
    | "distributed"
    | "artificial"
    | "unknown";
}
```

### 4.5 Culture

```ts
export interface CivilizationCulture {
  values: string[];
  traditions: string[];
  culturalDiversity: number; // 0–100

  scientificOpenness: number; // 0–100
  religiousInfluence: number; // 0–100
  individualism: number; // 0–100
  collectivism: number; // 0–100

  expansionistTendency: number; // 0–100
  isolationism: number; // 0–100
  diplomaticDisposition: number; // 0–100
}
```

### 4.6 Technology

```ts
export interface CivilizationTechnology {
  unlockedTechnologyIds: EntityId[];

  activeResearchProjectIds: EntityId[];

  researchOutput: number;

  specializations: {
    category: string;
    proficiency: number; // 0–100
  }[];
}
```

### 4.7 Economy

```ts
export interface CivilizationEconomy {
  economicStrength: number;
  industrialCapacity: number;
  researchCapacity: number;

  productionOutput: number;
  tradeVolume: number;

  economicModel:
    | "capitalist"
    | "socialist"
    | "communal"
    | "command"
    | "mixed"
    | "post-scarcity"
    | "other";
}
```

### 4.8 Territory

```ts
export interface CivilizationTerritory {
  controlledSystemIds: EntityId[];
  controlledSectorIds: EntityId[];
  colonyIds: EntityId[];

  expansionRate: number;

  territorialReach:
    | "planetary"
    | "system"
    | "regional"
    | "sector"
    | "intersector"
    | "intergalactic";
}
```

### 4.9 Diplomacy and military

```ts
export interface CivilizationDiplomacy {
  knownCivilizationIds: EntityId[];

  diplomaticDisposition: number; // 0–100
  trustworthiness: number; // 0–100
  hostility: number; // 0–100

  preferredRelations: (
    | "cooperation"
    | "trade"
    | "neutrality"
    | "dominance"
    | "isolation"
    | "conquest"
  )[];
}

export interface CivilizationMilitary {
  militaryStrength: number;
  technologicalLevel: number;

  aggression: number; // 0–100
  defensiveOrientation: number; // 0–100

  fleetIds: EntityId[];
}
```

## 5. Original design recommendations

| Question | Recommendation |
|----------|----------------|
| Can a species be non-sentient? | Yes. Most generated life should probably be non-sentient. |
| Can a species exist without civilization? | Absolutely. |
| Can civilizations contain multiple species? | Yes. |
| Can a species belong to multiple civilizations? | Yes, through separate populations and political/cultural affiliations. |
| Is a civilization the same as an empire? | No. Keep political entities separate. |
| Should population be stored on Species? | No. Store population groups independently. |
| Should intelligence determine civilization eligibility? | No. Use multiple cognitive and technological characteristics. |
| Should species have a homeworld? | Their origin should reference one, but populations may exist elsewhere. |
