import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { allBodies } from '../space/bodies.js';
import { NUTRILLIUM_ORE } from '../space/deposits.js';
import { distanceToNearestStart } from '../space/shape.js';
import { tuning } from '../tuning/index.js';
import { generateBiosphere } from './biosphere.js';
import { bondedSpeciesOn, placeBondedSpecies } from './bonded.js';
import { insideStartingRegion, placeEnclaves } from './enclaves.js';
import { generateBodySpecies } from './species.js';

const tools = GENERATOR_V1;
const b = tuning.life.bonded.value;
const GALAXIES = ['bonded-1', 'bonded-2', 'bonded-3', 'bonded-4', 'bonded-5', 'bonded-6'].map(
  (text) => {
    const seed = tools.seeds.root(text);
    const galaxy = tools.space.galaxy(seed);
    const placements = placeEnclaves(seed, tools, galaxy);
    return {
      text,
      seed,
      galaxy,
      placements,
      bonded: placeBondedSpecies(seed, tools, galaxy, placements),
    };
  },
);

describe('Nutrillium-Bonded Species (AR-0088)', () => {
  it('places a few per galaxy', () => {
    for (const g of GALAXIES) {
      expect(g.bonded.length, g.text).toBeGreaterThanOrEqual(b.count[0]);
      expect(g.bonded.length, g.text).toBeLessThanOrEqual(b.count[1]);
      expect(new Set(g.bonded.map((x) => x.systemId)).size).toBe(g.bonded.length);
    }
    const places = new Set(GALAXIES.flatMap((g) => g.bonded.map((x) => x.place)));
    expect([...places].sort()).toEqual(['danger', 'power']);
  });

  it('puts each on a world with rich Nutrillium, in a dangerous or held place', () => {
    const problems: string[] = [];
    for (const g of GALAXIES) {
      for (const x of g.bonded) {
        const system = g.galaxy.field.nearest(x.position, 3).find((y) => y.id === x.systemId);
        if (!system) throw new Error(`no system ${x.systemId}`);
        const detail = g.galaxy.system(system);
        const body = allBodies(detail.planets).find((y) => y.id === x.bodyId);
        const physics = detail.physics.get(x.bodyId);
        if (!body || !physics) throw new Error(`no body ${x.bodyId}`);
        const deposit = g.galaxy
          .bodies(system)
          .get(x.bodyId)
          ?.deposits.find((d) => d.id === x.depositId);
        if (deposit?.material !== NUTRILLIUM_ORE || deposit.grade !== 'rich') {
          problems.push(`${x.id}: no rich Nutrillium`);
        }
        const species = generateBodySpecies(detail.seed, tools, {
          stars: detail.stars,
          body,
          conditions: physics,
          biosphere: generateBiosphere(detail.seed, tools, body, physics),
          bondedSpeciesIds: bondedSpeciesOn(g.bonded, x.systemId, x.bodyId),
        });
        const bonded = species.filter((s) => s.nutrilliumBonded);
        if (bonded.map((s) => s.id).join() !== x.speciesId) problems.push(`${x.id}: flag`);
        for (const s of bonded) {
          const [lo, hi] = b.affinity;
          if (s.genome.nutrilliumAffinity < lo || s.genome.nutrilliumAffinity > hi)
            problems.push(`${x.id}: affinity`);
          if (s.unclassified === null) problems.push(`${x.id}: sapient`);
        }
        if (species.some((s) => !s.nutrilliumBonded && s.genome.nutrilliumAffinity !== 0))
          problems.push(`${x.id}: affinity on an unbonded species`);
        if (x.place === 'power') {
          const power = g.placements.find((p) => p.id === x.powerId);
          if (!power?.sectorIds.includes(system.sectorId)) problems.push(`${x.id}: not held`);
        } else {
          const danger =
            physics.radiation >= b.hazardRadiation ||
            species.some(
              (s) =>
                s.unclassified?.disposition === 'hostile' &&
                s.unclassified.threat >= b.dangerThreat,
            );
          if (!danger) problems.push(`${x.id}: not dangerous`);
        }
        if (g.placements.some((p) => p.homeBodyId === x.bodyId)) problems.push(`${x.id}: a home`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('never places one in or near a starting region', () => {
    for (const g of GALAXIES) {
      const arrivals = new Set(g.galaxy.starts().map((s) => s.arrivalSystemId));
      for (const x of g.bonded) {
        expect(insideStartingRegion(g.galaxy, x.position)).toBe(false);
        expect(arrivals.has(x.systemId)).toBe(false);
        expect(distanceToNearestStart(g.galaxy.shape, x.position)).toBeGreaterThanOrEqual(
          b.startClearance,
        );
      }
    }
  });

  it('leaves species generation unchanged without bonded IDs', () => {
    const g = GALAXIES[0];
    const x = g?.bonded[0];
    if (!g || !x) throw new Error('no bonded species');
    const system = g.galaxy.field.nearest(x.position, 3).find((y) => y.id === x.systemId);
    if (!system) throw new Error('no system');
    const detail = g.galaxy.system(system);
    const body = allBodies(detail.planets).find((y) => y.id === x.bodyId);
    const physics = detail.physics.get(x.bodyId);
    if (!body || !physics) throw new Error('no body');
    const input = {
      stars: detail.stars,
      body,
      conditions: physics,
      biosphere: generateBiosphere(detail.seed, tools, body, physics),
    };
    const plain = generateBodySpecies(detail.seed, tools, input);
    const marked = generateBodySpecies(detail.seed, tools, {
      ...input,
      bondedSpeciesIds: [x.speciesId],
    });
    expect(plain.every((s) => !s.nutrilliumBonded)).toBe(true);
    const strip = (s: (typeof plain)[number]) => ({
      ...s,
      nutrilliumBonded: false,
      genome: { ...s.genome, nutrilliumAffinity: 0 },
    });
    expect(marked.map(strip)).toEqual(plain);
  });

  it('matches the seed regression fixture', () => {
    const g = GALAXIES[0];
    if (!g) throw new Error('no galaxy');
    expect(
      placeBondedSpecies(g.seed, tools, g.galaxy, g.placements).map((x) => [
        x.systemId,
        x.speciesId,
        x.place,
        x.powerId,
      ]),
    ).toEqual(FIXTURE);
  }, 30_000);
});

const FIXTURE: unknown[] = [
  ['s-5-2:15-1:3', 'b3-m1:sp3', 'danger', null],
  ['s-9-7:5-12:4', 'b4-m1:sp2', 'danger', null],
  ['s-9-3:4-9:1', 'b3-m1:sp1', 'danger', null],
  ['s-8-8:6-11:0', 'b12:sp11', 'danger', null],
  ['s-4-9:4-5:0', 'b3-m2:sp1', 'danger', null],
];
