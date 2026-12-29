import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { distance, sectorById } from '../space/index.js';
import { tuning } from '../tuning/index.js';
import {
  insideStartingRegion,
  placeEnclaves,
  sectorTouchesStartingRegion,
  type EnclavePlacement,
} from './enclaves.js';
import { isSapient } from './species.js';

const tools = GENERATOR_V1;
const e = tuning.life.enclaves.value;
const GALAXIES = ['enclaves-1', 'enclaves-2', 'enclaves-3', 'enclaves-4'].map((text) => {
  const seed = tools.seeds.root(text);
  const galaxy = tools.space.galaxy(seed);
  return { text, seed, galaxy, enclaves: placeEnclaves(seed, tools, galaxy) };
});
const byType = (list: readonly EnclavePlacement[], type: EnclavePlacement['type']) =>
  list.filter((x) => x.type === type);

describe('civilization placement (AR-0085)', () => {
  it('places 50–80 Enclaves with the target type shares', () => {
    for (const { text, enclaves } of GALAXIES) {
      expect(enclaves.length, text).toBeGreaterThanOrEqual(e.count[0]);
      expect(enclaves.length, text).toBeLessThanOrEqual(e.count[1]);
      const powers = byType(enclaves, 'interstellar-power').length;
      expect(powers, text).toBeGreaterThanOrEqual(e.powers[0]);
      expect(powers, text).toBeLessThanOrEqual(e.powers[1]);
      const locals = byType(enclaves, 'local-spacefarer').length / enclaves.length;
      const pre = byType(enclaves, 'pre-spacefaring').length / enclaves.length;
      expect(locals, text).toBeGreaterThan(0.22);
      expect(locals, text).toBeLessThan(0.38);
      expect(pre, text).toBeGreaterThan(0.5);
      expect(pre, text).toBeLessThan(0.7);
      expect(new Set(enclaves.map((x) => x.id)).size).toBe(enclaves.length);
    }
  });

  it('roots every Enclave in a home world with a sapient founder', () => {
    for (const { enclaves } of GALAXIES) {
      for (const enclave of enclaves) {
        expect(isSapient(enclave.founder.cognition)).toBe(true);
        expect(enclave.founder.homeBodyId).toBe(enclave.homeBodyId);
        expect(enclave.founder.unclassified).toBeNull();
        expect(enclave.systemIds[0]).toBe(enclave.homeSystemId);
      }
      expect(new Set(enclaves.map((x) => x.homeSystemId)).size).toBe(enclaves.length);
    }
  });

  it('keeps the starting-region limits (L6) for every seed', () => {
    for (const { text, galaxy, enclaves } of GALAXIES) {
      const arrivals = new Set(galaxy.starts().map((s) => s.arrivalSystemId));
      // Held systems sit within `localReach` of their home.
      const positions = new Map<string, { x: number; y: number }>();
      for (const enclave of enclaves) {
        for (const sys of galaxy.field.systemsWithin(enclave.homePosition, e.localReach)) {
          positions.set(sys.id, sys.position);
        }
      }
      const problems: string[] = [];
      for (const enclave of enclaves) {
        if (enclave.type === 'pre-spacefaring') continue;
        for (const id of enclave.systemIds) {
          if (arrivals.has(id)) problems.push(`${enclave.id} holds arrival system ${id}`);
          const at = positions.get(id);
          if (!at) problems.push(`${enclave.id}: ${id} is far from home`);
          if (at && insideStartingRegion(galaxy, at))
            problems.push(`${enclave.id}: ${id} is in a starting region`);
        }
        if (enclave.type === 'interstellar-power') {
          for (const id of enclave.sectorIds) {
            const cell = sectorById(galaxy.shape.params, id);
            if (!cell || sectorTouchesStartingRegion(galaxy, cell))
              problems.push(`${enclave.id}: sector ${id}`);
          }
          const home = enclave.homePosition;
          if (galaxy.starts().some((s) => distance(s.center, home) < e.powerStartClearance)) {
            problems.push(`${enclave.id}: home too near a start`);
          }
        } else if (enclave.sectorIds.length > 0) {
          problems.push(`${enclave.id}: a ${enclave.type} holding sectors`);
        }
      }
      expect(problems, text).toEqual([]);
    }
  });

  it('never overlaps territories at the start', () => {
    for (const { text, enclaves } of GALAXIES) {
      const spacefaring = enclaves.filter((x) => x.type !== 'pre-spacefaring');
      const systems = spacefaring.flatMap((x) => x.systemIds);
      expect(new Set(systems).size, text).toBe(systems.length);
      const sectors = spacefaring.flatMap((x) => x.sectorIds);
      expect(new Set(sectors).size, text).toBe(sectors.length);
      const powerSectors = new Set(sectors);
      const held = new Set(systems);
      for (const local of byType(enclaves, 'local-spacefarer')) {
        for (const id of local.systemIds) {
          expect(powerSectors.has(id.split(':')[0] ?? ''), `${text} ${local.id}`).toBe(false);
        }
        expect(local.systemIds.length).toBeLessThanOrEqual(1 + e.localExtraSystems[1]);
      }
      for (const pre of byType(enclaves, 'pre-spacefaring')) {
        expect(held.has(pre.homeSystemId), `${text} ${pre.id}`).toBe(false);
        expect(pre.systemIds).toEqual([pre.homeSystemId]);
      }
    }
  });

  it('puts an Enclave within sector range of most starts, and clusters the rest', () => {
    for (const { text, galaxy, enclaves } of GALAXIES) {
      const near = galaxy
        .starts()
        .filter((s) =>
          enclaves.some((x) => distance(s.center, x.homePosition) <= e.sectorRange),
        ).length;
      expect(near / galaxy.starts().length, text).toBeGreaterThan(0.5);
      const perCluster = new Map<number, number>();
      for (const x of enclaves) {
        if (x.cluster !== null) perCluster.set(x.cluster, (perCluster.get(x.cluster) ?? 0) + 1);
      }
      expect(Math.max(...perCluster.values()), text).toBeGreaterThanOrEqual(3);
    }
  });

  it('is deterministic and places known Enclaves for a known seed', () => {
    const [first] = GALAXIES;
    if (!first) throw new Error('no galaxy');
    const again = placeEnclaves(first.seed, tools, tools.space.galaxy(first.seed));
    expect(again).toEqual(first.enclaves);
    expect(
      first.enclaves
        .slice(0, 6)
        .map(({ id, type, homeSystemId, homeBodyId, systemIds, sectorIds }) => ({
          id,
          type,
          homeSystemId,
          homeBodyId,
          systemIds,
          sectorIds,
        })),
    ).toMatchSnapshot();
  }, 60_000);
});
