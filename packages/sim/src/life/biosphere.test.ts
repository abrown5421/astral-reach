import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  allBodies,
  generateBodyPhysics,
  generateBodyRegions,
  generatePlanetarySystem,
  generateSystemStars,
  rateNativeLife,
  type Body,
  type BodyPhysics,
} from '../space/index.js';
import { tuning } from '../tuning/index.js';
import {
  BIOSPHERE_RICHNESS,
  generateBiosphere,
  layerSpeciesCounts,
  regionSpeciesCounts,
  type Biosphere,
} from './biosphere.js';

const tools = GENERATOR_V1;
const SYSTEMS = 4000;

interface Row {
  readonly seed: ReturnType<typeof tools.seeds.root>;
  readonly body: Body;
  readonly physics: BodyPhysics;
  readonly biosphere: Biosphere;
}
const ROWS: Row[] = [];
for (let i = 0; i < SYSTEMS; i++) {
  const seed = tools.seeds.root(`biosphere-${i}`);
  const stars = generateSystemStars(seed, tools);
  const planets = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, planets);
  for (const body of allBodies(planets)) {
    const p = physics.get(body.id);
    if (!p) throw new Error(`no physics for ${body.id}`);
    ROWS.push({ seed, body, physics: p, biosphere: generateBiosphere(seed, tools, body, p) });
  }
}
const WORLDS = ROWS.filter((r) => r.physics.surface);
const barren = (p: BodyPhysics) =>
  p.atmosphere.kind === 'none' || p.radiation >= tuning.life.lifeChance.value.energyRadiation;

describe('biospheres (AR-0082)', () => {
  it('puts life on about 10–15% of worlds, weighted by physics', () => {
    const alive = WORLDS.filter((r) => r.biosphere.surface !== null).length;
    const rate = alive / WORLDS.length;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.15);
    // Worlds with air bear life far more often than barren ones.
    const rateOf = (rows: Row[]) => rows.filter((r) => r.biosphere.surface).length / rows.length;
    const withAir = rateOf(WORLDS.filter((r) => !barren(r.physics)));
    const bare = rateOf(WORLDS.filter((r) => barren(r.physics)));
    expect(withAir).toBeGreaterThan(4 * bare);
  });

  it('leaves barren worlds only hardy or exotic life, and poor', () => {
    const problems: string[] = [];
    const hardyMax = tuning.life.richness.value.hardyMax;
    for (const { body, physics, biosphere } of WORLDS) {
      const life = biosphere.surface;
      if (!life || !barren(physics)) continue;
      if (!life.hardy) problems.push(`${body.id}: non-hardy life on a barren world`);
      if (BIOSPHERE_RICHNESS.indexOf(life.richness) > hardyMax) {
        problems.push(`${body.id}: ${life.richness} life on a barren world`);
      }
      if (life.biochemistry !== 'carbon-water' && life.biochemistry !== 'energy') {
        problems.push(`${body.id}: ${life.biochemistry} life on a barren world`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('feeds the native-life factor into habitability', () => {
    const problems: string[] = [];
    for (const { body, physics, biosphere } of WORLDS) {
      const expected = rateNativeLife(biosphere.nativeLife);
      if (physics.factors.nativeLife !== expected) {
        problems.push(`${body.id}: factor ${physics.factors.nativeLife}, biosphere ${expected}`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    const ratings = new Set(WORLDS.map((r) => r.physics.factors.nativeLife));
    expect(ratings.has('habitable')).toBe(true);
  });

  it('sizes biospheres by richness, and spreads species over regions', () => {
    const problems: string[] = [];
    const ranges = tuning.life.richness.value.species;
    for (const { seed, body, physics, biosphere } of WORLDS.slice(0, 20_000)) {
      const life = biosphere.surface;
      if (!life) continue;
      const [min, max] = ranges[BIOSPHERE_RICHNESS.indexOf(life.richness)] ?? [0, 0];
      if (life.speciesCount < min || life.speciesCount > max) {
        problems.push(`${body.id}: ${life.speciesCount} species for ${life.richness}`);
      }
      const regions = generateBodyRegions(seed, tools, body, physics).regions;
      const counts = regionSpeciesCounts(seed, tools, biosphere, regions);
      if (!counts.some((c) => c > 0)) problems.push(`${body.id}: no region holds life`);
      if (counts.some((c) => c > life.speciesCount)) problems.push(`${body.id}: region > world`);
      counts.forEach((c, i) => {
        const region = regions[i];
        if (region && c > 0 !== (region.nativeLife !== 'none')) {
          problems.push(`${body.id}/${region.id}: native life disagrees with ${String(c)} species`);
        }
      });
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('puts space-dwelling life only in giants, belts and rings', () => {
    const problems: string[] = [];
    let giants = 0;
    let giantLife = 0;
    for (const { seed, body, physics, biosphere } of ROWS) {
      const giant = body.type === 'gas-giant' || body.type === 'ice-giant';
      if (giant) {
        giants++;
        if (biosphere.space) giantLife++;
      }
      if (!biosphere.space) continue;
      const place = biosphere.space.place;
      const ok =
        (place === 'atmosphere' && giant) ||
        (place === 'belt' && body.type === 'asteroid-belt') ||
        (place === 'rings' && body.rings && !giant);
      if (!ok) problems.push(`${body.id}: ${place} life on a ${body.type}`);
      if (giant) {
        const layers = generateBodyRegions(seed, tools, body, physics).atmosphereLayers;
        const counts = layerSpeciesCounts(biosphere, layers);
        if (!counts.some((c) => c > 0)) problems.push(`${body.id}: no layer holds life`);
        if ((counts.at(-1) ?? 0) > 0) problems.push(`${body.id}: life in the deep layer`);
      }
      if (body.type === 'comet' && biosphere.surface) problems.push(`${body.id}: comet life`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    const rate = giantLife / giants;
    expect(rate).toBeGreaterThan(tuning.life.spaceLife.value.giant / 2);
    expect(rate).toBeLessThan(tuning.life.spaceLife.value.giant * 2);
  });

  it('is deterministic and refuses another body’s conditions', () => {
    const row = WORLDS.find((r) => r.biosphere.surface !== null);
    const other = WORLDS.find((r) => r.body.id !== row?.body.id);
    if (!row || !other) throw new Error('no living world');
    expect(generateBiosphere(row.seed, tools, row.body, row.physics)).toEqual(row.biosphere);
    expect(() => generateBiosphere(row.seed, tools, row.body, other.physics)).toThrow();
  });

  it('produces known biospheres for known seeds', () => {
    const summary = ROWS.slice(0, 400)
      .filter((r) => r.biosphere.surface || r.biosphere.space)
      .slice(0, 12)
      .map(({ body, biosphere }) => ({
        body: body.id,
        surface: biosphere.surface,
        space: biosphere.space,
        nativeLife: biosphere.nativeLife,
      }));
    expect(summary).toMatchSnapshot();
  });
});
