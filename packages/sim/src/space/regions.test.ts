import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import {
  bandFor,
  climateFor,
  generateBodyPhysics,
  generateBodyRegions,
  generatePlanetarySystem,
  generateSystemStars,
  HAZARDS,
  regionCountRange,
  regionTemperature,
  WATER_TERRAINS,
  type Body,
  type BodyPhysics,
  type BodyRegions,
} from './index.js';

const tools = GENERATOR_V1;
const N = 1500;
interface Row {
  readonly body: Body;
  readonly physics: BodyPhysics;
  readonly regions: BodyRegions;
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
      ROWS.push({ body, physics: found, regions: generateBodyRegions(seed, tools, body, found) });
    }
  }
}
const SURFACE = ROWS.filter((r) => r.physics.surface);
const GIANTS = ROWS.filter((r) => r.body.type === 'gas-giant' || r.body.type === 'ice-giant');

describe('regions (AR-0073)', () => {
  it('is deterministic and matches the stored fixture', () => {
    const seed = tools.seeds.root('system-7');
    const stars = generateSystemStars(seed, tools);
    const planets = generatePlanetarySystem(seed, tools, stars);
    const physics = generateBodyPhysics(seed, tools, stars, planets);
    const first = planets.bodies.find((b) => physics.get(b.id)?.surface);
    if (!first) throw new Error('fixture system has no surface body');
    const p = physics.get(first.id);
    if (!p) throw new Error('no physics');
    const a = generateBodyRegions(seed, tools, first, p);
    const b = generateBodyRegions(seed, tools, first, p);
    expect(a).toEqual(b);
    expect({
      bodyId: a.bodyId,
      slots: a.orbitalSlots.length,
      regions: a.regions.map((r) => [r.id, r.terrain, r.climate, r.hazards.join('+'), r.neighbors]),
    }).toMatchSnapshot();
  });

  it('gives region counts that follow size', () => {
    const problems: string[] = [];
    for (const { body, regions } of SURFACE) {
      const [min, max] = regionCountRange(body.radius);
      const n = regions.regions.length;
      if (n < Math.max(1, min) || n > max) problems.push(`${body.id} r=${body.radius}: ${n}`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    const planets = SURFACE.filter((r) => r.body.parentId === null && r.body.radius >= 0.5);
    const moons = SURFACE.filter((r) => r.body.radius < 0.25);
    const avg = (rows: Row[]) =>
      rows.reduce((s, r) => s + r.regions.regions.length, 0) / rows.length;
    expect(avg(planets)).toBeGreaterThanOrEqual(6);
    expect(avg(planets)).toBeLessThanOrEqual(12);
    expect(avg(moons)).toBeLessThan(avg(planets));
  });

  it('keeps every region well formed', () => {
    const problems: string[] = [];
    for (const { body, regions, physics } of SURFACE) {
      const total = regions.regions.reduce((s, r) => s + r.areaShare, 0);
      if (Math.abs(total - 1) > 1e-9) problems.push(`${body.id}: shares sum to ${total}`);
      const ids = regions.regions.map((r) => r.id);
      if (new Set(ids).size !== ids.length) problems.push(`${body.id}: duplicate IDs`);
      for (const r of regions.regions) {
        if (r.latitude < -90 || r.latitude > 90) problems.push(`${body.id}/${r.id}: latitude`);
        if (r.band !== bandFor(r.latitude)) problems.push(`${body.id}/${r.id}: band`);
        // Native life comes from the body's biosphere (AR-0082): a region's is the world's or none.
        const world = physics.factors.nativeLife;
        if (r.nativeLife !== 'none' && r.nativeLife.rating !== world) {
          problems.push(`${body.id}/${r.id}: native life differs from the world's`);
        }
        const sorted = HAZARDS.filter((h) => r.hazards.includes(h));
        if (sorted.join() !== r.hazards.join()) problems.push(`${body.id}/${r.id}: hazard order`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('fits terrain and climate to the body physics', () => {
    const problems: string[] = [];
    for (const { body, physics, regions } of SURFACE) {
      const liquid = ['lakes', 'seas', 'oceans'].includes(physics.water);
      for (const r of regions.regions) {
        const where = `${body.id}/${r.id} (${r.terrain}, ${physics.water}, ${r.climate})`;
        if (r.temperature !== regionTemperature(physics, r.band)) problems.push(`${where}: temp`);
        if (r.climate !== climateFor(r.temperature)) problems.push(`${where}: climate`);
        if (WATER_TERRAINS.has(r.terrain) && (!liquid || r.climate === 'frozen')) {
          problems.push(`${where}: open water`);
        }
        if (r.terrain === 'wetlands' && !liquid) problems.push(`${where}: dry wetlands`);
        if (r.terrain === 'ice' && physics.water === 'none') problems.push(`${where}: dry ice`);
        if (r.terrain === 'ice' && (r.climate === 'hot' || r.climate === 'scorching')) {
          problems.push(`${where}: hot ice`);
        }
        if (r.terrain === 'desert' && physics.atmosphere.kind === 'none') {
          problems.push(`${where}: airless desert`);
        }
        if (r.hazards.includes('storms') && physics.atmosphere.pressure < 0.1) {
          problems.push(`${where}: airless storms`);
        }
        if (r.hazards.includes('toxic-air') !== (physics.atmosphere.kind === 'toxic')) {
          problems.push(`${where}: toxic air`);
        }
        if (r.hazards.includes('extreme-cold') !== (r.climate === 'frozen')) {
          problems.push(`${where}: cold hazard`);
        }
        if (r.hazards.includes('volcanism') !== (r.terrain === 'volcanic')) {
          problems.push(`${where}: volcanism`);
        }
      }
      if (regions.regions.every((r) => WATER_TERRAINS.has(r.terrain))) {
        problems.push(`${body.id}: no land`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('shows the expected spread: water worlds wet, cold worlds icy, airless worlds cratered', () => {
    const share = (rows: Row[], test: (t: string) => boolean) => {
      const all = rows.flatMap((r) => r.regions.regions);
      return all.filter((r) => test(r.terrain)).length / all.length;
    };
    const oceans = SURFACE.filter((r) => r.physics.water === 'oceans');
    const frozen = SURFACE.filter((r) => r.physics.water === 'frozen');
    const airless = SURFACE.filter(
      (r) =>
        r.physics.atmosphere.kind === 'none' &&
        (r.physics.water === 'none' || r.physics.water === 'trace'),
    );
    expect(oceans.length).toBeGreaterThan(20);
    expect(share(oceans, (t) => t === 'ocean' || t === 'ocean-shelf')).toBeGreaterThan(0.5);
    expect(share(frozen, (t) => t === 'ice')).toBeGreaterThan(0.5);
    expect(share(airless, (t) => t === 'craters')).toBeGreaterThan(0.3);
    // Temperature swings: equators warmer than poles on bodies with thin air.
    const thin = SURFACE.flatMap((r) =>
      r.physics.atmosphere.pressure < 1 ? r.regions.regions.map((g) => ({ g, t: r.physics })) : [],
    );
    const equator = thin.filter(({ g }) => g.band === 'equatorial');
    const pole = thin.filter(({ g }) => g.band === 'polar');
    const delta = (xs: typeof thin) =>
      xs.reduce((s, { g, t }) => s + g.temperature - t.temperature, 0) / xs.length;
    expect(delta(equator)).toBeGreaterThan(0);
    expect(delta(pole)).toBeLessThan(0);
  });

  it('connects every body into one map with symmetric borders', () => {
    const problems: string[] = [];
    for (const { body, regions } of SURFACE) {
      const byId = new Map(regions.regions.map((r) => [r.id, r]));
      for (const r of regions.regions) {
        for (const n of r.neighbors) {
          if (n === r.id) problems.push(`${body.id}/${r.id}: borders itself`);
          if (!byId.get(n)?.neighbors.includes(r.id)) problems.push(`${body.id}: ${r.id}->${n}`);
        }
        if (regions.regions.length > 1 && r.neighbors.length === 0) {
          problems.push(`${body.id}/${r.id}: isolated`);
        }
      }
      const start = regions.regions[0];
      if (!start) continue;
      const seen = new Set([start.id]);
      const queue = [start.id];
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        for (const n of byId.get(id)?.neighbors ?? []) {
          if (!seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      if (seen.size !== regions.regions.length) problems.push(`${body.id}: not connected`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('gives giants Atmosphere Layers and no regions, and every body Orbital Slots', () => {
    expect(GIANTS.length).toBeGreaterThan(100);
    const problems: string[] = [];
    const ranges = tuning.generation.atmosphereLayers.value;
    for (const { body, physics, regions } of GIANTS) {
      if (regions.regions.length !== 0) problems.push(`${body.id}: giant with regions`);
      if (regions.atmosphereLayers.map((l) => l.depth).join() !== 'upper,middle,deep') {
        problems.push(`${body.id}: layers`);
      }
      regions.atmosphereLayers.forEach((l, i) => {
        const [min, max] = ranges[i] ?? [0, 0];
        if (l.pressure < min || l.pressure > max) problems.push(`${body.id}/${l.id}: pressure`);
        if (l.temperature < physics.temperature) problems.push(`${body.id}/${l.id}: colder`);
      });
    }
    for (const { body, physics, regions } of ROWS) {
      if (!physics.surface && regions.regions.length) problems.push(`${body.id}: regions`);
      const giant = body.type === 'gas-giant' || body.type === 'ice-giant';
      if (!giant && regions.atmosphereLayers.length) problems.push(`${body.id}: layers`);
      if (regions.orbitalSlots.length < 1) problems.push(`${body.id}: no slots`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('refuses physics for another body', () => {
    const a = SURFACE[0];
    const b = SURFACE.find((r) => r.body.id !== a?.body.id);
    if (!a || !b) throw new Error('need two bodies');
    const seed = tools.seeds.root('system-0');
    expect(() => generateBodyRegions(seed, tools, a.body, b.physics)).toThrow();
  });
});
