// Species from physics (AR-0083, 0095, 0036 Q60, principles 1, 2 and 7): each species of a body's
// biosphere is derived from its home world's conditions through explicit rules, so the facts are
// consistent and rules can read them. Very high gravity makes short, dense, strong species; dim red
// stars make infrared eyes; thick air or dark water make chemical and pressure senses.
//
// Every species draws the same fixed list of numbers from its own stream whatever its world is
// like, and the rules turn conditions plus those numbers into traits. Two worlds that differ in one
// factor therefore give species that differ only where that factor matters.
//
// Sapience is computed from several cognitive traits (`isSapient`), never one score. Wild species
// always fall short of it; only the founding species of an Enclave's home world crosses it
// (`enclaveHome`, placed by AR-0085), so sapient life always has an Enclave.

import type { Rng, Seed } from '../rng/index.js';
import { bodySeedFor, type Body } from '../space/bodies.js';
import type { GenerationTools } from '../space/shape.js';
import type { SystemStars } from '../space/stellar.js';
import { tuning } from '../tuning/index.js';
import type { Biosphere, LifeConditions, SurfaceLife } from './biosphere.js';
import {
  BODY_PLANS,
  COMMUNICATION,
  GROUP_STRUCTURES,
  LOCOMOTION,
  SENSES,
  SpeciesSchema,
  TROPHIC_ROLES,
  type Biochemistry,
  type Disposition,
  type Habitat,
  type LifeForm,
  type Species,
  type TrophicRole,
} from './schemas.js';

type BodyPlan = (typeof BODY_PLANS)[number];
type Locomotion = (typeof LOCOMOTION)[number];
type Sense = (typeof SENSES)[number];
type GroupStructure = (typeof GROUP_STRUCTURES)[number];
type Communication = (typeof COMMUNICATION)[number];

export interface SpeciesInput {
  readonly stars: SystemStars;
  readonly body: Body;
  readonly conditions: LifeConditions;
  readonly biosphere: Biosphere;
  /** True for an Enclave's home body (AR-0085): its first species is the sapient founder. */
  readonly enclaveHome?: boolean;
  /** The body's Nutrillium-Bonded Species (AR-0088, `bondedSpeciesOn`). */
  readonly bondedSpeciesIds?: readonly string[];
}

/** How many numbers each species draws, in order (`ROLL` names them). */
const ROLLS = 24;
const ROLL = {
  synthetic: 0,
  role: 1,
  form: 2,
  habitat: 3,
  plan: 4,
  size: 5,
  strength: 6,
  durability: 7,
  speed: 8,
  aggression: 9,
  territoriality: 10,
  cooperation: 11,
  adaptability: 12,
  curiosity: 13,
  cognition: 14,
  reproduction: 15,
  lifespan: 16,
  group: 17,
  senses: 18,
  disease: 19,
  nutrition: 20,
  complexity: 21,
  stability: 22,
  extra: 23,
} as const;

/** The cognitive traits sapience is computed from (communication aside). */
export type CognitiveTraits = Omit<Species['cognition'], 'communication'>;

/** How far a species' cognitive traits go toward sapience: their mean, counting a hive's mind. */
export function sapienceScore(cognition: CognitiveTraits): number {
  const mind = Math.max(cognition.individualIntelligence, cognition.collectiveIntelligence);
  return (
    (mind +
      cognition.selfAwareness +
      cognition.abstractThought +
      cognition.toolUse +
      cognition.languageComplexity) /
    5
  );
}

/**
 * Sapient: the cognitive traits together reach the threshold and none lags far behind. A hive with
 * simple members counts its collective mind.
 */
export function isSapient(cognition: CognitiveTraits): boolean {
  const s = tuning.life.species.value.sapience;
  const mind = Math.max(cognition.individualIntelligence, cognition.collectiveIntelligence);
  const parts = [
    mind,
    cognition.selfAwareness,
    cognition.abstractThought,
    cognition.toolUse,
    cognition.languageComplexity,
  ];
  return sapienceScore(cognition) >= s.score && Math.min(...parts) >= s.floor;
}

/** Every species of a body: its surface life, then its space-dwelling life. */
export function generateBodySpecies(
  systemSeed: Seed,
  tools: GenerationTools,
  input: SpeciesInput,
): Species[] {
  const { body, conditions, biosphere } = input;
  if (conditions.bodyId !== body.id || biosphere.bodyId !== body.id) {
    throw new Error('conditions or biosphere belong to another body');
  }
  const bodySeed = bodySeedFor(systemSeed, tools, body.id);
  const out: Species[] = [];
  const surface = biosphere.surface;
  const surfaceCount = surface?.speciesCount ?? 0;
  const spaceCount = biosphere.space?.speciesCount ?? 0;
  for (let i = 0; i < surfaceCount + spaceCount; i++) {
    const id = `${body.id}:sp${String(i + 1)}`;
    const rng = tools.rng(tools.seeds.stream(bodySeed, 'species', id));
    const rolls = Array.from({ length: ROLLS }, () => rng.nextFloat());
    const founder = input.enclaveHome === true && i === 0 && surface !== null;
    out.push(
      speciesFrom(rng, rolls, {
        id,
        index: i,
        input,
        surface: i < surfaceCount ? surface : null,
        founder,
        firstOfPlace: i === 0 || i === surfaceCount,
      }),
    );
  }
  const bonded = new Set(input.bondedSpeciesIds ?? []);
  return out.map((s) => (bonded.has(s.id) ? bond(tools, bodySeed, s) : s));
}

/** Marks a Nutrillium-Bonded Species, from its own stream so no other species changes. */
function bond(tools: GenerationTools, bodySeed: Seed, species: Species): Species {
  const [lo, hi] = tuning.life.bonded.value.affinity;
  const rng = tools.rng(tools.seeds.stream(bodySeed, 'species-bonded', species.id));
  return {
    ...species,
    nutrilliumBonded: true,
    genome: { ...species.genome, nutrilliumAffinity: round(rng.range(lo, hi), 1) },
  };
}

interface Context {
  readonly id: string;
  readonly index: number;
  readonly input: SpeciesInput;
  /** The world's surface life, or null for a space-dwelling species. */
  readonly surface: SurfaceLife | null;
  readonly founder: boolean;
  /** The first surface species, or the first space-dwelling one: a producer, the base of its chain. */
  readonly firstOfPlace: boolean;
}

function speciesFrom(rng: Rng, rolls: readonly number[], ctx: Context): Species {
  const t = tuning.life.species.value;
  const { conditions, stars, body } = ctx.input;
  const r = (name: keyof typeof ROLL) => rolls[ROLL[name]] ?? 0;
  const gravity = Math.max(0.05, conditions.gravity);
  const lg = Math.log2(gravity);

  // Kind of life.
  const space = ctx.surface === null;
  const microbial =
    !space &&
    !ctx.founder &&
    (ctx.surface?.richness === 'microbial' || (ctx.surface?.hardy ?? false));
  let biochemistry: Biochemistry = space
    ? spaceChemistry(conditions.temperature, r('extra'))
    : (ctx.surface?.biochemistry ?? 'carbon-water');
  if (!ctx.founder && !microbial && r('synthetic') < t.syntheticChance) biochemistry = 'synthetic';
  const exotic = biochemistry === 'energy';

  // Food chain: the first species of a world (and of its space life) is a producer.
  const trophicRole: TrophicRole = ctx.founder
    ? pick(['omnivore', 'predator', 'grazer'], r('role'))
    : ctx.firstOfPlace || microbial
      ? 'producer'
      : weighted(TROPHIC_ROLES, (role) => t.trophicWeights[role], r('role'));

  const form: LifeForm = exotic
    ? 'distributed'
    : microbial
      ? pick(['individual', 'colonial'], r('form'))
      : weighted(
          ['individual', 'colonial', 'collective', 'distributed'] as const,
          (f) => t.formWeights[f] * (f === 'colonial' && trophicRole !== 'producer' ? 0.2 : 1),
          r('form'),
        );

  const habitat: Habitat = space ? 'space' : pick(ctx.surface?.habitats ?? ['land'], r('habitat'));

  // Body: size falls with gravity, mass follows size; strength and durability rise with gravity.
  const sizes = t.lengthMeters[microbial ? 'microbial' : trophicRole];
  const habitatScale =
    habitat === 'water' ? 1.5 : habitat === 'space' ? 3 : habitat === 'air' ? 0.6 : 1;
  const length = logLerp(sizes, r('size')) * habitatScale * gravity ** -t.gravitySizeExponent;
  const formless = exotic || form === 'distributed';
  const massKg = formless ? null : t.massPerCubicMeter * length ** 3 * gravity ** 0.2;
  const lengthMeters = exotic ? null : round(length, 6);
  const macro = !microbial;
  const strength = macro
    ? clamp(t.strengthBase + 25 * lg + r('strength') * 40)
    : clamp(r('strength') * 5);
  const durability = macro
    ? clamp(
        t.durabilityBase + 18 * lg + 8 * Math.log2(1 + conditions.radiation) + r('durability') * 35,
      )
    : clamp(20 + r('durability') * 40);
  const speed =
    macro && trophicRole !== 'producer'
      ? clamp(t.speedBase - 20 * lg + r('speed') * 40)
      : clamp(r('speed') * 5);

  const plan: BodyPlan = exotic
    ? 'formless'
    : bodyPlanFor(trophicRole, habitat, gravity, form, microbial, r('plan'));
  const locomotion = locomotionFor(plan, habitat, trophicRole);
  const senses = sensesFor(stars, conditions, habitat, biochemistry, r('senses'));

  // Behavior.
  const roleAggression = t.roleAggression[trophicRole];
  const aggression = clamp(roleAggression + (r('aggression') - 0.5) * 50);
  const territoriality = clamp(roleAggression * 0.8 + (r('territoriality') - 0.5) * 60);
  const cooperation = clamp(
    (form === 'collective' ? 85 : form === 'colonial' ? 70 : 35) + (r('cooperation') - 0.5) * 40,
  );
  const adaptability = clamp(30 + r('adaptability') * 60);
  const curiosity = clamp(r('curiosity') * 100);
  const groupStructure = groupFor(form, trophicRole, cooperation, r('group'));

  // Cognition: wild species stay below sapience; an Enclave's founder crosses it.
  const cognition = cognitionFor(ctx.founder, form, microbial, trophicRole, rng, r('cognition'));
  const communication = communicationFor(conditions, habitat, biochemistry, ctx.founder);

  // Lifecycle: bigger lives longer and breeds slower.
  const scale = massKg === null ? 1 : Math.max(1e-9, massKg);
  const lifespan = microbial ? 0.01 : Math.min(400, Math.max(0.2, 3 * scale ** 0.2));
  const reproductionRate = clamp(85 - 12 * Math.log10(scale + 1) + (r('reproduction') - 0.5) * 20);

  // Tolerances around the home world.
  const spread = 15 + adaptability * 0.5;
  const pressure = conditions.atmosphere.pressure;
  const tolerance = {
    temperatureKelvin: {
      min: round(Math.max(1, conditions.temperature - spread), 1),
      max: round(conditions.temperature + spread, 1),
    },
    gravityG: { min: round(gravity * 0.6, 3), max: round(gravity * (1.3 + adaptability / 200), 3) },
    pressureBar:
      pressure <= 0
        ? { min: 0, max: 0.05 }
        : { min: round(pressure * 0.4, 4), max: round(pressure * 2.5, 4) },
    radiationEarthRadiation: {
      min: 0,
      max: round(Math.max(1, conditions.radiation) * (1.5 + adaptability / 50), 3),
    },
  };

  // What it means to a Commander.
  const sapient = isSapient(cognition);
  const threat =
    microbial || (exotic && trophicRole === 'producer')
      ? clamp(r('extra') * 5)
      : clamp(((strength + speed) / 2) * (aggression / 100) * sizeThreat(massKg) * t.threatScale);
  const unclassified = sapient
    ? null
    : { disposition: dispositionFor(aggression, trophicRole, microbial), threat: round(threat, 1) };
  const edibleChemistry = biochemistry === 'carbon-water';
  const huntable =
    !sapient &&
    !microbial &&
    massKg !== null &&
    massKg >= t.huntableMassKg[0] &&
    massKg <= t.huntableMassKg[1] &&
    habitat !== 'underground';
  const edible = huntable && edibleChemistry;
  const nutrition = edible ? clamp(40 + r('nutrition') * 50) : 0;
  const diseaseRisk = round(
    edibleChemistry
      ? t.diseaseRisk[0] + r('disease') * (t.diseaseRisk[1] - t.diseaseRisk[0])
      : r('disease') * 0.02,
    4,
  );

  const complexity = clamp(
    (microbial ? 10 : 35) +
      Math.log10(scale + 1) * 8 +
      sapienceScore(cognition) * 0.3 +
      r('complexity') * 20,
  );
  const stabilityBudget = clamp(30 + r('stability') * 60 - 6 * Math.log2(1 + conditions.radiation));

  return SpeciesSchema.parse({
    id: ctx.id,
    homeBodyId: body.id,
    biochemistry,
    form,
    habitat,
    tolerance,
    body: {
      plan,
      massKg: massKg === null ? null : round(massKg, 6),
      lengthMeters,
      locomotion,
      senses,
      strength: round(strength, 1),
      durability: round(durability, 1),
      speed: round(speed, 1),
    },
    metabolism: {
      trophicRole,
      energySource: energyFor(trophicRole, habitat, biochemistry, conditions),
    },
    lifecycle: {
      lifespanGameYears: { min: round(lifespan * 0.7, 3), max: round(lifespan * 1.3, 3) },
      reproduction: reproductionFor(form, microbial, biochemistry, r('reproduction')),
      reproductionRate: round(reproductionRate, 1),
    },
    cognition: { ...cognition, communication },
    behavior: {
      aggression: round(aggression, 1),
      territoriality: round(territoriality, 1),
      cooperation: round(cooperation, 1),
      adaptability: round(adaptability, 1),
      curiosity: round(curiosity, 1),
      groupStructure,
    },
    unclassified,
    harvest: { huntable, edible, nutrition: round(nutrition, 1), diseaseRisk },
    nutrilliumBonded: false,
    genome: {
      complexity: round(complexity, 1),
      stabilityBudget: round(stabilityBudget, 1),
      nutrilliumAffinity: 0,
    },
  });
}

function cognitionFor(
  founder: boolean,
  form: LifeForm,
  microbial: boolean,
  role: TrophicRole,
  rng: Rng,
  roll: number,
): CognitiveTraits {
  const t = tuning.life.species.value.cognition;
  if (founder) {
    // An Enclave's founder: every trait well past the threshold; a hive's members may be simple.
    const high = () => round(t.founder[0] + rng.nextFloat() * (t.founder[1] - t.founder[0]), 1);
    const collective = form === 'collective';
    return {
      individualIntelligence: collective ? round(20 + rng.nextFloat() * 30, 1) : high(),
      collectiveIntelligence: collective ? high() : round(30 + rng.nextFloat() * 40, 1),
      selfAwareness: high(),
      abstractThought: high(),
      toolUse: high(),
      languageComplexity: high(),
    };
  }
  const cap = microbial || role === 'producer' ? t.simpleCap : t.wildCap * (0.4 + 0.6 * roll);
  const trait = () => round(rng.nextFloat() * cap, 1);
  return {
    individualIntelligence: trait(),
    collectiveIntelligence:
      form === 'collective' ? round(Math.min(t.wildCap, trait() * 1.5), 1) : trait(),
    selfAwareness: trait(),
    abstractThought: trait(),
    toolUse: trait(),
    languageComplexity: trait(),
  };
}

function dispositionFor(aggression: number, role: TrophicRole, microbial: boolean): Disposition {
  const d = tuning.life.species.value.disposition;
  if (microbial) return 'neutral';
  const bias = role === 'predator' ? d.predatorBias : 0;
  if (aggression + bias >= d.hostile) return 'hostile';
  if (aggression < d.friendly) return 'friendly';
  return 'neutral';
}

function sizeThreat(massKg: number | null): number {
  if (massKg === null) return 0.8;
  return Math.min(1.5, Math.max(0.05, Math.log10(massKg + 1) / 2));
}

function spaceChemistry(temperature: number, roll: number): Biochemistry {
  if (roll < 0.25) return 'energy';
  if (roll < 0.5) return 'silicon';
  return temperature < 240 ? 'carbon-ammonia' : 'carbon-water';
}

function bodyPlanFor(
  role: TrophicRole,
  habitat: Habitat,
  gravity: number,
  form: LifeForm,
  microbial: boolean,
  roll: number,
): BodyPlan {
  if (microbial) return 'amorphous';
  if (form === 'distributed') return 'amorphous';
  if (role === 'producer') return pick(['sessile', 'radial', 'amorphous'], roll);
  if (habitat === 'water') return pick(['finned', 'serpentine', 'radial'], roll);
  if (habitat === 'air') return 'winged';
  if (habitat === 'space') return pick(['radial', 'amorphous', 'winged'], roll);
  if (habitat === 'underground') return pick(['serpentine', 'multipedal'], roll);
  // Heavy worlds favor many legs and low bodies; light ones tall walkers and fliers.
  return weighted(
    ['bipedal', 'quadrupedal', 'multipedal', 'serpentine', 'winged'] as const,
    (p) =>
      p === 'bipedal'
        ? 2 / gravity
        : p === 'winged'
          ? 1 / gravity ** 2
          : p === 'multipedal'
            ? gravity
            : p === 'serpentine'
              ? 0.5 + gravity * 0.3
              : 2,
    roll,
  );
}

function locomotionFor(plan: BodyPlan, habitat: Habitat, role: TrophicRole): Locomotion[] {
  if (role === 'producer' && plan === 'sessile') return ['rooted'];
  if (habitat === 'space') return ['drifting'];
  if (habitat === 'water') return ['swimming'];
  if (habitat === 'air' || plan === 'winged') return ['flying'];
  if (habitat === 'underground') return ['burrowing'];
  if (plan === 'serpentine' || plan === 'amorphous' || plan === 'radial') return ['crawling'];
  if (plan === 'formless') return ['floating'];
  return ['walking'];
}

function sensesFor(
  stars: SystemStars,
  conditions: LifeConditions,
  habitat: Habitat,
  biochemistry: Biochemistry,
  roll: number,
): Sense[] {
  const out = new Set<Sense>();
  const star = stars.primary.temperature;
  const dark =
    habitat === 'underground' || (habitat === 'water' && conditions.atmosphere.pressure > 5);
  if (!dark) out.add(star < 4000 ? 'infrared' : star > 7500 ? 'ultraviolet' : 'sight');
  if (habitat === 'water') out.add(roll < 0.5 ? 'pressure' : 'electric');
  if (conditions.atmosphere.pressure >= 0.1 && habitat !== 'water')
    out.add(roll < 0.4 ? 'echolocation' : 'hearing');
  if (conditions.atmosphere.pressure >= 2 || dark) out.add('chemical');
  if (conditions.radiation >= 4 || biochemistry === 'energy') out.add('radiation');
  if (biochemistry === 'synthetic' || roll > 0.85) out.add('magnetic');
  if (out.size === 0) out.add('chemical');
  return SENSES.filter((s) => out.has(s));
}

function communicationFor(
  conditions: LifeConditions,
  habitat: Habitat,
  biochemistry: Biochemistry,
  founder: boolean,
): Communication[] {
  const out = new Set<Communication>();
  if (biochemistry === 'synthetic') out.add('digital');
  if (biochemistry === 'energy') out.add('electromagnetic');
  if (conditions.atmosphere.pressure >= 0.1 && (habitat === 'land' || habitat === 'air'))
    out.add('vocal');
  if (habitat === 'underground') out.add('vibration');
  if (habitat !== 'underground') out.add('visual');
  out.add('chemical');
  if (founder) out.add('gestural');
  return COMMUNICATION.filter((c) => out.has(c));
}

function groupFor(
  form: LifeForm,
  role: TrophicRole,
  cooperation: number,
  roll: number,
): GroupStructure {
  if (form === 'collective') return 'hive';
  if (form === 'distributed' || form === 'colonial') return 'network';
  if (role === 'producer') return 'solitary';
  if (cooperation >= 60) return role === 'predator' ? 'pack' : roll < 0.5 ? 'herd' : 'swarm';
  if (cooperation >= 35) return role === 'predator' ? 'pack' : 'pair';
  return 'solitary';
}

function energyFor(
  role: TrophicRole,
  habitat: Habitat,
  biochemistry: Biochemistry,
  conditions: LifeConditions,
): Species['metabolism']['energySource'] {
  if (biochemistry === 'energy') return 'radiation';
  if (biochemistry === 'synthetic') return 'electrical';
  if (role !== 'producer') return 'consumption';
  if (habitat === 'underground' || conditions.atmosphere.kind === 'none') return 'chemosynthesis';
  if (conditions.temperature > 450) return 'geothermal';
  return 'photosynthesis';
}

function reproductionFor(
  form: LifeForm,
  microbial: boolean,
  biochemistry: Biochemistry,
  roll: number,
): Species['lifecycle']['reproduction'] {
  if (biochemistry === 'synthetic') return 'assembly';
  if (microbial) return 'fission';
  if (form === 'colonial') return 'budding';
  if (form === 'distributed') return 'spores';
  return roll < 0.75 ? 'sexual' : 'asexual';
}

function logLerp([min, max]: readonly [number, number], roll: number): number {
  return Math.exp(Math.log(min) + (Math.log(max) - Math.log(min)) * roll);
}

function pick<T>(items: readonly T[], roll: number): T {
  const item = items[Math.min(items.length - 1, Math.floor(roll * items.length))];
  if (item === undefined) throw new Error('nothing to pick');
  return item;
}

function weighted<T>(items: readonly T[], weight: (item: T) => number, roll: number): T {
  const weights = items.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let left = roll * total;
  for (let i = 0; i < items.length; i++) {
    left -= weights[i] ?? 0;
    if (left < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}

function clamp(n: number): number {
  return Math.min(100, Math.max(0, n));
}

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
