import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  allBodies,
  atLeast,
  ceilingsHold,
  createStarField,
  generateBodyPhysics,
  generateGalaxyShape,
  generatePlanetarySystem,
  generateSystemStars,
  HABITABILITY_FACTORS,
  habitabilityTier,
  improveTier,
  rateAtmosphere,
  rateGravity,
  rateNativeLife,
  rateRadiation,
  rateTemperature,
  rateWater,
  systemSeedFor,
  type Body,
  type BodyPhysics,
  type FactorRatings,
  type SystemStars,
} from './index.js';

const tools = GENERATOR_V1;
const N = 3000;
interface Row {
  readonly body: Body;
  readonly orbit: number;
  readonly stars: SystemStars;
  readonly physics: BodyPhysics;
  readonly system: number;
}
const ROWS: Row[] = [];
for (let i = 0; i < N; i++) {
  const seed = tools.seeds.root(`system-${i}`);
  const stars = generateSystemStars(seed, tools);
  const planets = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, planets);
  for (const planet of planets.bodies) {
    for (const body of [planet, ...planet.moons]) {
      const found = physics.get(body.id);
      if (!found) throw new Error(`no physics for ${body.id}`);
      ROWS.push({ body, orbit: planet.orbit, stars, physics: found, system: i });
    }
  }
}
const SURFACE = ROWS.filter((r) => r.physics.surface);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

describe('body physics (AR-0072)', () => {
  it('covers every body', () => {
    const seed = tools.seeds.root('system-1');
    const stars = generateSystemStars(seed, tools);
    const planets = generatePlanetarySystem(seed, tools, stars);
    const physics = generateBodyPhysics(seed, tools, stars, planets);
    expect([...physics.keys()]).toEqual(allBodies(planets).map((b) => b.id));
  });

  it('is physically consistent: hotter nearer bright stars, gravity from mass and size', () => {
    const problems: string[] = [];
    for (const { body, orbit, stars, physics } of ROWS) {
      const flux = stars.centralBrightness / orbit ** 2;
      // Without air, temperature is starlight and reflectivity alone.
      if (physics.atmosphere.pressure === 0) {
        const scaled = physics.temperature / flux ** 0.25;
        if (scaled < 278.6 * 0.25 ** 0.25 - 1e-6 || scaled > 278.6 * 0.9 ** 0.25 + 1e-6) {
          problems.push(`${body.id}: bare temperature off`);
        }
      }
      // An atmosphere only warms.
      if (physics.temperature < 278.6 * flux ** 0.25 * 0.25 ** 0.25 - 1e-6) {
        problems.push(`${body.id}: colder than bare rock`);
      }
      const gravity = body.radius > 0 ? body.mass / body.radius ** 2 : 0;
      if (Math.abs(physics.gravity - gravity) > 1e-12) problems.push(`${body.id}: gravity`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    // Hot-zone bodies are hotter than cold-zone ones.
    const zoneTemp = (zone: string) =>
      mean(SURFACE.filter((r) => r.body.zone === zone).map((r) => r.physics.temperature));
    expect(zoneTemp('hot')).toBeGreaterThan(zoneTemp('temperate'));
    expect(zoneTemp('temperate')).toBeGreaterThan(zoneTemp('cold'));
  });

  it('gives larger rocky worlds thicker atmospheres', () => {
    const pressure = (type: string) =>
      mean(
        SURFACE.filter((r) => r.body.type === type && r.body.parentId === null).map(
          (r) => r.physics.atmosphere.pressure,
        ),
      );
    expect(pressure('super-earth')).toBeGreaterThan(pressure('rocky'));
    expect(pressure('rocky')).toBeGreaterThan(pressure('dwarf'));
    expect(pressure('dwarf')).toBeLessThan(0.05);
  });

  it('keeps atmosphere and water consistent with pressure and temperature', () => {
    const problems: string[] = [];
    for (const { body, physics } of ROWS) {
      const { kind, pressure, gas } = physics.atmosphere;
      if (kind === 'none' && (pressure !== 0 || gas !== null)) problems.push(`${body.id}: none`);
      if (kind === 'breathable' && (gas !== 'nitrogen-oxygen' || pressure < 0.5 || pressure > 3)) {
        problems.push(`${body.id}: breathable`);
      }
      if (physics.water === 'frozen' && physics.temperature >= 253)
        problems.push(`${body.id}: ice`);
      if (
        ['lakes', 'seas', 'oceans'].includes(physics.water) &&
        (physics.temperature < 253 || physics.temperature > 373 || pressure < 0.01)
      ) {
        problems.push(`${body.id}: liquid water`);
      }
      const giant = body.type === 'gas-giant' || body.type === 'ice-giant';
      if (giant !== (physics.composition === 'gaseous')) problems.push(`${body.id}: composition`);
      if ((body.type === 'ice' || body.type === 'comet') && physics.composition !== 'ice-rich') {
        problems.push(`${body.id}: icy composition`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('shields radiation with air and a magnetic field, and raises it around active stars', () => {
    const radiation = (match: (r: Row) => boolean) =>
      mean(
        SURFACE.filter(match).map(
          (r) => r.physics.radiation / (r.stars.centralBrightness / r.orbit ** 2),
        ),
      );
    const quiet = (r: Row) => !r.stars.primary.flares && !r.stars.primary.highRadiation;
    expect(radiation((r) => r.stars.primary.highRadiation)).toBeGreaterThan(radiation(quiet));
    expect(radiation((r) => quiet(r) && r.physics.atmosphere.pressure > 1)).toBeLessThan(
      radiation((r) => quiet(r) && r.physics.atmosphere.pressure === 0),
    );
  });
});

describe('habitability (AR-0072, 0065)', () => {
  it('rates each factor on the tier scale', () => {
    expect(rateGravity(1)).toBe('ideal');
    expect(rateGravity(1.4)).toBe('habitable');
    expect(rateGravity(0.3)).toBe('harsh');
    expect(rateGravity(5)).toBe('hostile');
    expect(rateTemperature(288)).toBe('ideal');
    expect(rateTemperature(260)).toBe('habitable');
    expect(rateTemperature(100)).toBe('hostile');
    expect(rateRadiation(1)).toBe('ideal');
    expect(rateRadiation(50)).toBe('harsh');
    expect(rateRadiation(500)).toBe('hostile');
    expect(rateAtmosphere('breathable', 1)).toBe('ideal');
    expect(rateAtmosphere('breathable', 2.5)).toBe('habitable');
    expect(rateAtmosphere('thin', 0.2)).toBe('marginal');
    expect(rateAtmosphere('toxic', 5)).toBe('harsh');
    expect(rateAtmosphere('none', 0)).toBe('harsh');
    expect(rateAtmosphere('toxic', 90)).toBe('hostile');
    expect(rateWater('oceans')).toBe('ideal');
    expect(rateWater('lakes')).toBe('habitable');
    expect(rateWater('frozen')).toBe('marginal');
    expect(rateWater('none')).toBe('harsh');
    expect(rateNativeLife('none')).toBe('ideal');
    expect(rateNativeLife({ rating: 'harsh' })).toBe('harsh');
  });

  it('sets the tier from the six factors: the worst one decides', () => {
    const ideal: FactorRatings = {
      gravity: 'ideal',
      temperature: 'ideal',
      atmosphere: 'ideal',
      water: 'ideal',
      radiation: 'ideal',
      nativeLife: 'ideal',
    };
    expect(habitabilityTier(ideal)).toBe('ideal');
    for (const factor of HABITABILITY_FACTORS) {
      expect(habitabilityTier({ ...ideal, [factor]: 'marginal' })).toBe('marginal');
    }
    expect(habitabilityTier({ ...ideal, water: 'habitable', radiation: 'harsh' })).toBe('harsh');
    const wrong = ROWS.filter(
      (r) => r.physics.habitability !== habitabilityTier(r.physics.factors),
    );
    expect(wrong).toEqual([]);
    // No surface, no colony.
    expect(ROWS.filter((r) => !r.physics.surface && r.physics.habitability !== 'hostile')).toEqual(
      [],
    );
  });

  it('takes native life as an input that can lower the tier', () => {
    const row = SURFACE.find((r) => atLeast(r.physics.habitability, 'habitable'));
    if (!row) throw new Error('no habitable world');
    const seed = tools.seeds.root(`system-${row.system}`);
    const planets = generatePlanetarySystem(seed, tools, row.stars);
    const physics = generateBodyPhysics(seed, tools, row.stars, planets, (body) =>
      body.id === row.body.id ? { rating: 'harsh' } : 'none',
    );
    expect(physics.get(row.body.id)?.habitability).toBe('harsh');
    expect(physics.get(row.body.id)?.factors.nativeLife).toBe('harsh');
  });

  it('gives every factor a hidden ceiling, never worse than now', () => {
    expect(ROWS.filter((r) => !ceilingsHold(r.physics))).toEqual([]);
    const factors = [...HABITABILITY_FACTORS].sort().join();
    expect(ROWS.filter((r) => Object.keys(r.physics.ceilings).sort().join() !== factors)).toEqual(
      [],
    );
    expect(SURFACE.filter((r) => r.physics.ceilings.gravity !== r.physics.factors.gravity)).toEqual(
      [],
    );
    const better = SURFACE.filter(
      (r) => r.physics.ceilings.temperature !== r.physics.factors.temperature,
    );
    expect(better.length / SURFACE.length).toBeGreaterThan(0.4);
    expect(improveTier('hostile', 2)).toBe('marginal');
    expect(improveTier('habitable', 3)).toBe('ideal');
  });

  it('makes Habitable-or-better worlds uncommon, and Ideal rarer still', () => {
    const systems = new Set(
      SURFACE.filter((r) => atLeast(r.physics.habitability, 'habitable')).map((r) => r.system),
    );
    const share = systems.size / N;
    expect(share).toBeGreaterThan(0.01);
    expect(share).toBeLessThan(0.06);
    const ideal = SURFACE.filter((r) => r.physics.habitability === 'ideal').length;
    const habitable = SURFACE.filter((r) => r.physics.habitability === 'habitable').length;
    expect(ideal).toBeLessThan(habitable);
    // Home world candidates (Harsh or better) are far more common.
    const harshOrBetter = new Set(
      SURFACE.filter((r) => atLeast(r.physics.habitability, 'harsh')).map((r) => r.system),
    );
    expect(harshOrBetter.size / N).toBeGreaterThan(0.3);
  });
});

describe('body physics regression (AR-0072)', () => {
  it('produces known output for a known system', () => {
    const galaxySeed = tools.seeds.root('astral-reach');
    const field = createStarField(galaxySeed, tools, generateGalaxyShape(galaxySeed, tools));
    const system = field.systemsWithin({ x: 0, y: 0 }, 25)[0];
    if (!system) throw new Error('no system');
    const seed = systemSeedFor(galaxySeed, tools, system);
    const stars = generateSystemStars(seed, tools);
    const planets = generatePlanetarySystem(seed, tools, stars);
    const round = (n: number) => Number(n.toPrecision(3));
    const physics = generateBodyPhysics(seed, tools, stars, planets);
    expect(
      planets.bodies.slice(0, 6).map((b) => {
        const p = physics.get(b.id);
        if (!p) throw new Error('missing');
        return [
          b.id,
          round(p.gravity),
          Math.round(p.temperature),
          p.atmosphere.kind,
          p.water,
          round(p.radiation),
          p.composition,
          p.habitability,
        ];
      }),
    ).toMatchInlineSnapshot(`
      [
        [
          "b1",
          1.34,
          864,
          "toxic",
          "trace",
          194,
          "metal-rich",
          "hostile",
        ],
        [
          "b2",
          0.283,
          592,
          "none",
          "trace",
          94.6,
          "silicate",
          "hostile",
        ],
        [
          "b3",
          0.611,
          480,
          "toxic",
          "trace",
          8.08,
          "silicate",
          "hostile",
        ],
        [
          "b4",
          2.2,
          394,
          "toxic",
          "trace",
          0.133,
          "silicate",
          "hostile",
        ],
        [
          "b5",
          0.949,
          286,
          "toxic",
          "none",
          0.000706,
          "gaseous",
          "hostile",
        ],
        [
          "b6",
          0.509,
          252,
          "toxic",
          "none",
          0.000274,
          "gaseous",
          "hostile",
        ],
      ]
    `);
  });
});
