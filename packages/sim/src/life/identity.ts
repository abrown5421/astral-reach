// Enclave identity (AR-0086, 0095 L2, 0036 Q60): each placed Enclave becomes a full Enclave, with an
// archetype picked by weighted roll from its type and its home world's World Affinities, traits
// rolled within the archetype's ranges, cultures, government, technology and Nutrillium knowledge,
// internal factions (0033), opinion of A.R.I. (random, 0032), View of Uplift (0085), readiness
// inputs, and combat character (0059 88o: cohesion from collectivism and discipline, doctrine from
// the archetype).
//
// Scavenger Clans arise only near wreckage (a ruin or anomaly site, AR-0078). History's wreckage
// (AR-0087, `wreckageFacts`) is computed from the Enclaves, so it can't pick archetypes. Every Penal Colony carries a link to the Enclave that exiled it: a living spacefaring
// Enclave, or a vanished one (`vanished-<id>`).

import type { Rng, Seed } from '../rng/index.js';
import { allBodies, type Body } from '../space/bodies.js';
import type { GalaxyGeneration } from '../space/galaxy.js';
import type { BodyPhysics } from '../space/physics.js';
import type { GenerationTools } from '../space/shape.js';
import type { SystemStars } from '../space/stellar.js';
import { tuning } from '../tuning/index.js';
import type { ArchetypeTuning, WorldTrait } from '../tuning/archetypes.js';
import { generateBiosphere, type Biosphere } from './biosphere.js';
import type { EnclavePlacement } from './enclaves.js';
import {
  ENCLAVE_ARCHETYPES,
  ENCLAVE_TYPES,
  EnclaveSchema,
  type Culture,
  type Enclave,
  type EnclaveArchetype,
  type EnclaveType,
  type Faction,
  type NutrilliumKnowledge,
  type Species,
} from './schemas.js';

/** Nutrillium knowledge by Enclave type (0032). */
export const NUTRILLIUM_BY_TYPE: Readonly<Record<EnclaveType, NutrilliumKnowledge>> = {
  'pre-spacefaring': 'none',
  'local-spacefarer': 'nt-8',
  'interstellar-power': 'nt-8-and-nt-9',
};

/** The home-world traits World Affinities weigh. */
export function worldTraitsOf(input: {
  readonly stars: SystemStars;
  readonly body: Body;
  readonly ringed: boolean;
  readonly physics: BodyPhysics;
  readonly biosphere: Biosphere;
  readonly founder: Species;
  readonly wreckage: boolean;
}): Set<WorldTrait> {
  const { stars, body, physics, biosphere, founder } = input;
  const out = new Set<WorldTrait>();
  if (physics.gravity >= 1.5) out.add('heavy-gravity');
  if (physics.gravity <= 0.6) out.add('light-gravity');
  if (body.radius < 0.5 || body.parentId !== null) out.add('small-body');
  if (physics.radiation >= 4 || stars.primary.highRadiation || stars.primary.flares) {
    out.add('high-radiation');
  }
  if (input.ringed) out.add('ringed');
  if (stars.primary.starClass === 'red-dwarf') out.add('red-dwarf');
  if (physics.water === 'none' || physics.water === 'trace') out.add('arid');
  if (physics.water === 'oceans') out.add('ocean');
  if (physics.atmosphere.pressure >= 3) out.add('thick-air');
  if (physics.atmosphere.kind === 'toxic') out.add('toxic-air');
  if (physics.temperature < 240) out.add('cold');
  if (physics.temperature > 330) out.add('hot');
  if (
    physics.atmosphere.kind === 'breathable' &&
    physics.temperature >= 260 &&
    physics.temperature <= 310
  ) {
    out.add('temperate');
  }
  const richness = biosphere.surface?.richness;
  if (richness === 'rich' || richness === 'teeming') out.add('teeming');
  if (input.wreckage) out.add('wreckage');
  if (founder.form === 'collective') out.add('hive-founder');
  return out;
}

/** Each archetype's pick weight for an Enclave of `type` on a world with `traits`. */
export function archetypeWeights(
  type: EnclaveType,
  traits: ReadonlySet<WorldTrait>,
): Record<EnclaveArchetype, number> {
  const table = tuning.life.archetypes.value;
  const t = ENCLAVE_TYPES.indexOf(type);
  return Object.fromEntries(
    ENCLAVE_ARCHETYPES.map((id) => {
      const a: ArchetypeTuning = table[id];
      if (a.requires !== null && !traits.has(a.requires)) return [id, 0];
      let w = a.types[t] ?? 0;
      for (const trait of traits) w *= a.affinities[trait] ?? 1;
      return [id, w];
    }),
  ) as Record<EnclaveArchetype, number>;
}

/** Every placed Enclave in full. */
export function generateEnclaves(
  galaxySeed: Seed,
  tools: GenerationTools,
  galaxy: GalaxyGeneration,
  placements: readonly EnclavePlacement[],
): Enclave[] {
  const living = placements.filter((p) => p.type !== 'pre-spacefaring');
  return placements.map((placement) => {
    const rng = tools.rng(tools.seeds.stream(galaxySeed, 'enclave', placement.id));
    return identityOf(rng, tools, galaxy, placement, living);
  });
}

function identityOf(
  rng: Rng,
  tools: GenerationTools,
  galaxy: GalaxyGeneration,
  placement: EnclavePlacement,
  living: readonly EnclavePlacement[],
): Enclave {
  const id = tuning.life.identity.value;
  const table = tuning.life.archetypes.value;
  const home = homeOf(galaxy, tools, placement);
  const wreckage = galaxy
    .sites()
    .within(placement.homePosition, id.wreckageRadius)
    .some((s) => s.kind === 'ruin' || s.kind === 'anomaly');
  const traits = worldTraitsOf({ ...home, founder: placement.founder, wreckage });

  // The archetype: weighted by type and World Affinities.
  const weights = archetypeWeights(placement.type, traits);
  const archetype = rng.weightedPick(ENCLAVE_ARCHETYPES, (a) => weights[a]);
  const a = table[archetype];
  const roll = ([lo, hi]: readonly [number, number]) => round(rng.range(lo, hi));

  const typeIndex = ENCLAVE_TYPES.indexOf(placement.type);
  const [techLo, techHi] = id.technology[typeIndex] ?? [0, 100];
  const technologyLevel = clamp(round(rng.range(techLo, techHi) + rng.range(...a.technology)));
  const stability = roll(a.stability);

  // Cultures: the founder's people, sometimes split.
  const [cMin, cMax] = id.cultures[typeIndex] ?? [1, 1];
  const cultureCount = rng.nextInt(cMin, cMax);
  const baseCollectivism = roll(a.collectivism);
  const baseDiscipline = roll(a.discipline);
  const baseReligiosity = roll(a.religiosity);
  const shares = splitShares(rng, cultureCount);
  const cultures: Culture[] = shares.map((share, i) => ({
    id: `${placement.id}:c${String(i + 1)}`,
    speciesIds: [placement.founder.id],
    values: rng.shuffle(a.values).slice(0, 2),
    collectivism: clamp(round(baseCollectivism + rng.range(-1, 1) * id.cultureJitter)),
    discipline: clamp(round(baseDiscipline + rng.range(-1, 1) * id.cultureJitter)),
    religiosity: clamp(round(baseReligiosity + rng.range(-1, 1) * id.cultureJitter)),
    nonInterference: rng.chance(a.nonInterference),
    share,
  }));

  // The View of Uplift: non-interference cultures disapprove (0085 61d).
  const meddlingShare = cultures.filter((c) => c.nonInterference).reduce((s, c) => s + c.share, 0);
  const upliftView = clamp(round(roll(a.upliftView) * (1 - 0.6 * (meddlingShare / 100))));

  // Combat character: cohesion from collectivism and discipline; doctrine from the archetype.
  const collectivism = weightedMean(cultures, (c) => c.collectivism);
  const discipline = weightedMean(cultures, (c) => c.discipline);
  const cohesion = clamp(round(0.4 * collectivism + 0.6 * discipline + rng.range(-5, 5)));
  const postures = Object.entries(a.postures) as [keyof typeof a.postures, number][];
  const posture = rng.weightedPick(postures, ([, w]) => w)[0];
  const retreatThreshold = clamp(round(60 - cohesion * 0.5 + rng.range(-5, 5)));

  // Factions (layer 6): more in bigger civilizations.
  const [fMin, fMax] = id.factions[typeIndex] ?? [1, 1];
  const kinds = Object.entries(a.factions) as [Faction['kind'], number][];
  const factions: Faction[] = Array.from({ length: rng.nextInt(fMin, fMax) }, (_, i) => ({
    id: `${placement.id}:f${String(i + 1)}`,
    civilizationIds: [placement.id],
    kind: rng.weightedPick(kinds, ([, w]) => w)[0],
    influence: round(rng.range(10, 70)),
    loyalty: clamp(round(rng.range(id.loyalty[0], id.loyalty[1]) * (0.6 + stability / 250))),
  }));

  // A Penal Colony's exiler: a living spacefaring Enclave, or one that has vanished.
  let exilerId: string | null = null;
  if (archetype === 'penal-colony') {
    const others = living.filter((p) => p.id !== placement.id);
    exilerId =
      others.length > 0 && rng.chance(id.livingExiler)
        ? rng.pick(others).id
        : `vanished-${placement.id}`;
  }

  return EnclaveSchema.parse({
    id: placement.id,
    civilization: {
      type: placement.type,
      archetype,
      homeSystemId: placement.homeSystemId,
      homeBodyId: placement.homeBodyId,
      speciesIds: [placement.founder.id],
      government: rng.pick(a.governments),
      technologyLevel,
      nutrilliumKnowledge: NUTRILLIUM_BY_TYPE[placement.type],
      stability,
      diplomaticDisposition: roll(a.diplomacy),
      expansionism: placement.type === 'pre-spacefaring' ? 0 : roll(a.expansionism),
      ariOpinion: round(rng.range(0, 100)),
      upliftView,
      exilerId,
      combat: {
        cohesion,
        posture,
        retreatThreshold,
        acceptsSurrender: rng.chance(a.acceptsSurrender),
      },
    },
    cultures,
    factions,
  });
}

function homeOf(
  galaxy: GalaxyGeneration,
  tools: GenerationTools,
  placement: EnclavePlacement,
): {
  stars: SystemStars;
  body: Body;
  ringed: boolean;
  physics: BodyPhysics;
  biosphere: Biosphere;
} {
  const system = galaxy.field
    .systemsWithin(placement.homePosition, 1)
    .find((s) => s.id === placement.homeSystemId);
  if (!system) throw new Error(`no home system for ${placement.id}`);
  const detail = galaxy.system(system);
  const bodies = allBodies(detail.planets);
  const body = bodies.find((b) => b.id === placement.homeBodyId);
  const physics = detail.physics.get(placement.homeBodyId);
  if (!body || !physics) throw new Error(`no home body for ${placement.id}`);
  const parent = bodies.find((b) => b.id === body.parentId);
  return {
    stars: detail.stars,
    body,
    ringed: body.rings || (parent?.rings ?? false),
    physics,
    biosphere: generateBiosphere(detail.seed, tools, body, physics),
  };
}

/** Shares (percent, summing to 100) for `count` cultures: the first is the largest. */
function splitShares(rng: Rng, count: number): number[] {
  if (count <= 1) return [100];
  const first = round(rng.range(50, 80));
  const rest = Array.from({ length: count - 1 }, () => rng.range(1, 2));
  const total = rest.reduce((s, r) => s + r, 0);
  const shares = [first, ...rest.map((r) => round(((100 - first) * r) / total))];
  // Rounding: give any remainder to the first culture.
  const sum = shares.reduce((s, r) => s + r, 0);
  shares[0] = round((shares[0] ?? 0) + 100 - sum);
  return shares;
}

function weightedMean(cultures: readonly Culture[], value: (c: Culture) => number): number {
  return cultures.reduce((s, c) => s + value(c) * c.share, 0) / 100;
}

function clamp(n: number): number {
  return Math.min(100, Math.max(0, n));
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
