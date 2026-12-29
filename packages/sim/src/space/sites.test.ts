import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import {
  ANOMALY_KINDS,
  createSiteMap,
  createStarField,
  distance,
  distanceToNearestStart,
  generateGalaxyShape,
  generateStartingRegions,
  generateSystemDetail,
  rarityZoneFor,
  RUIN_KINDS,
  sectorsInDisc,
} from './index.js';

const tools = GENERATOR_V1;
const s = tuning.generation.sites.value;
const galaxies = ['sites-a', 'sites-b', 'sites-c'].map((label) => {
  const seed = tools.seeds.root(label);
  const shape = generateGalaxyShape(seed, tools);
  const field = createStarField(seed, tools, shape);
  const starts = generateStartingRegions(seed, tools, shape, field);
  return { seed, shape, field, starts, sites: createSiteMap(seed, tools, shape, field, starts) };
});

describe('sites (AR-0078)', () => {
  it('puts a derelict in every arrival system, orbiting one of its bodies', () => {
    for (const { seed, field, starts, sites } of galaxies) {
      expect(sites.derelicts.map((d) => d.systemId)).toEqual(starts.map((r) => r.arrivalSystemId));
      for (const [i, derelict] of sites.derelicts.entries()) {
        const region = starts[i];
        if (!region) throw new Error('no region');
        const system = field
          .systemsWithin(region.center, 900)
          .find((x) => x.id === derelict.systemId);
        if (!system) throw new Error('no system');
        const detail = generateSystemDetail(seed, tools, system);
        const ids = detail.planets.bodies.flatMap((b) => [b.id, ...b.moons.map((m) => m.id)]);
        expect(ids).toContain(derelict.bodyId);
        expect(sites.inSystem(system).map((x) => x.id)).toContain(derelict.id);
      }
    }
  }, 120_000);

  it('places 7–12 Stations, spread out and clear of every start', () => {
    for (const { shape, sites } of galaxies) {
      const n = sites.stations.length;
      expect(n).toBeGreaterThanOrEqual(s.stationCount[0]);
      expect(n).toBeLessThanOrEqual(s.stationCount[1]);
      expect(sites.stations.map((x) => x.id)).toEqual(
        Array.from({ length: n }, (_, i) => `station-${String(i + 1)}`),
      );
      for (const station of sites.stations) {
        expect(distanceToNearestStart(shape, station.position)).toBeGreaterThanOrEqual(
          s.stationStartClearance,
        );
        for (const other of sites.stations) {
          if (other !== station) {
            // The spacing may relax a little when no layout fits, never by half.
            expect(distance(other.position, station.position)).toBeGreaterThan(
              s.stationMinSpacing * 0.5,
            );
          }
        }
      }
    }
  }, 120_000);

  it('scatters ruins and anomalies at their rates, rarer near the starts', () => {
    const counts = { ruin: [0, 0, 0, 0], anomaly: [0, 0, 0, 0], systems: [0, 0, 0, 0] };
    const { shape, field, sites } = galaxies[0] ?? {};
    if (!shape || !field || !sites) throw new Error('no galaxy');
    for (const sector of sectorsInDisc(shape).filter((_, i) => i % 3 === 0)) {
      for (const system of field.sector(sector.id)) {
        const zone = ['start', 'near', 'far', 'remote'].indexOf(
          rarityZoneFor(distanceToNearestStart(shape, system.position)),
        );
        counts.systems[zone] = (counts.systems[zone] ?? 0) + 1;
        for (const site of sites.inSystem(system)) {
          if (site.kind === 'ruin') {
            counts.ruin[zone] = (counts.ruin[zone] ?? 0) + 1;
            expect(RUIN_KINDS).toContain(site.variety);
            expect(site.bodyId).not.toBeNull();
          }
          if (site.kind === 'anomaly') {
            counts.anomaly[zone] = (counts.anomaly[zone] ?? 0) + 1;
            expect(ANOMALY_KINDS).toContain(site.variety);
          }
        }
      }
    }
    // Every Rarity Zone is real: each holds a fair share of the galaxy's systems.
    const total = counts.systems.reduce((x, y) => x + y, 0);
    for (const n of counts.systems) expect(n / total).toBeGreaterThan(0.02);
    const rate = (kind: 'ruin' | 'anomaly', zone: number) =>
      (counts[kind][zone] ?? 0) / (counts.systems[zone] ?? 1);
    for (const kind of ['ruin', 'anomaly'] as const) {
      // Ruins need a body with a surface, so they come in a little under their chance.
      const chances = kind === 'ruin' ? s.ruinChance : s.anomalyChance;
      for (let zone = 0; zone < 4; zone++) {
        const chance = chances[zone] ?? 0;
        expect(rate(kind, zone), `${kind} zone ${String(zone)}`).toBeLessThan(chance * 1.5 + 0.002);
      }
      expect(rate(kind, 3)).toBeGreaterThan(rate(kind, 0));
      expect(rate(kind, 3)).toBeGreaterThan((chances[3] ?? 0) * 0.5);
    }
  }, 300_000);

  it('answers by area the same as by system', () => {
    const { field, starts, sites } = galaxies[0] ?? {};
    const center = starts?.[0]?.center;
    if (!field || !sites || !center) throw new Error('no galaxy');
    const byArea = sites.within(center, 300);
    const bySystem = field.systemsWithin(center, 300).flatMap((x) => sites.inSystem(x));
    expect(byArea).toEqual(bySystem);
    expect(byArea.some((x) => x.kind === 'derelict')).toBe(true);
  }, 60_000);

  it('is deterministic and matches the stored fixture', () => {
    const { seed, shape, field, starts, sites } = galaxies[0] ?? {};
    if (!seed || !shape || !field || !starts || !sites) throw new Error('no galaxy');
    const again = createSiteMap(seed, tools, shape, field, starts);
    expect(again.stations).toEqual(sites.stations);
    expect(again.derelicts).toEqual(sites.derelicts);
    expect(
      [...sites.stations, ...sites.derelicts.slice(0, 3)].map(
        (x) => `${x.id} ${x.systemId} ${x.bodyId ?? '-'}`,
      ),
    ).toMatchSnapshot();
  }, 60_000);
});
