import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { checkBlocklist } from '../moderation/index.js';
import {
  bodyDesignations,
  createStarField,
  DESIGNATION_LETTERS,
  generateGalaxyShape,
  generatePlanetarySystem,
  generateSystemStars,
  roman,
  sectorsInDisc,
  starCode,
  starDesignations,
  systemSeedFor,
} from './index.js';

const tools = GENERATOR_V1;
const galaxySeed = tools.seeds.root('designations');
const shape = generateGalaxyShape(galaxySeed, tools);
const params = shape.params;
const side =
  Math.ceil((params.discRadius * (1 + params.discRadiusVariation)) / params.sectorSize) * 2;
const perSector = Math.round(params.sectorSize / params.subCellSize);
const CODE = /^[BCDFGHJLMNPRSTVXZ]{3}-\d{4,}$/;

describe('designations (AR-0075)', () => {
  it('gives every sector its own three-letter prefix that spells no word', () => {
    const prefixes = new Set<string>();
    for (let row = 0; row < side; row++) {
      for (let column = 0; column < side; column++) {
        const code = starCode(params, `s-${column}-${row}:0-0:0`);
        expect(code).toMatch(CODE);
        const prefix = code.slice(0, 3);
        prefixes.add(prefix);
        expect(checkBlocklist(prefix).allowed, prefix).toBe(true);
      }
    }
    expect(prefixes.size).toBe(side * side);
    expect(/[AEIOUY]/.test(DESIGNATION_LETTERS)).toBe(false);
  });

  it('numbers every place in a sector differently, so codes never collide in a galaxy', () => {
    const numbers = new Set<string>();
    let count = 0;
    for (let ly = 0; ly < perSector; ly++) {
      for (let lx = 0; lx < perSector; lx++) {
        for (let i = 0; i < params.starsPerSubCellAtPeak; i++) {
          numbers.add(starCode(params, `s-3-4:${lx}-${ly}:${i}`).slice(4));
          count++;
        }
      }
    }
    expect(numbers.size).toBe(count);
  });

  it('is unique across a sample of real systems', () => {
    const field = createStarField(galaxySeed, tools, shape);
    const sectors = sectorsInDisc(shape).filter((_, i) => i % 9 === 0);
    const codes = new Map<string, string>();
    const problems: string[] = [];
    for (const sector of sectors) {
      for (const system of field.sector(sector.id)) {
        const code = starCode(params, system.id);
        if (!CODE.test(code)) problems.push(`${system.id}: ${code}`);
        const other = codes.get(code);
        if (other !== undefined) problems.push(`${code}: ${other} and ${system.id}`);
        codes.set(code, system.id);
      }
    }
    expect(codes.size).toBeGreaterThan(1000);
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('refuses IDs that are not systems in the grid', () => {
    expect(() => starCode(params, 'nonsense')).toThrow();
    expect(() => starCode(params, `s-${side}-0:0-0:0`)).toThrow();
    expect(() => starCode(params, `s-0-0:${perSector}-0:0`)).toThrow();
    expect(() => starCode(params, `s-0-0:0-0:${params.starsPerSubCellAtPeak}`)).toThrow();
  });

  it('letters planets outward, numbers moons in Roman numerals, and names belts and comets', () => {
    const problems: string[] = [];
    for (let i = 0; i < 1500; i++) {
      const seed = tools.seeds.root(`system-${i}`);
      const stars = generateSystemStars(seed, tools);
      const system = generatePlanetarySystem(seed, tools, stars);
      const names = bodyDesignations('BRT-0001', system);
      if (new Set(names.values()).size !== names.size) problems.push(`system-${i}: duplicates`);
      let expected = 'b'.charCodeAt(0);
      for (const body of system.bodies) {
        const name = names.get(body.id) ?? '';
        if (body.type === 'asteroid-belt') {
          if (!/^BRT-0001 Belt \d+$/.test(name)) problems.push(`${body.id}: ${name}`);
        } else if (body.type === 'comet') {
          if (!/^BRT-0001 Comet \d+$/.test(name)) problems.push(`${body.id}: ${name}`);
        } else {
          const letter = String.fromCharCode(expected++);
          if (name !== `BRT-0001 ${letter}`) problems.push(`${body.id}: ${name}, wanted ${letter}`);
          body.moons.forEach((moon, k) => {
            if (names.get(moon.id) !== `${name}-${roman(k + 1)}`) {
              problems.push(`${moon.id}: ${names.get(moon.id) ?? ''}`);
            }
          });
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('adds A, B, C to the stars of a multiple system', () => {
    let single = false;
    let multiple = false;
    for (let i = 0; i < 200 && !(single && multiple); i++) {
      const stars = generateSystemStars(tools.seeds.root(`system-${i}`), tools);
      const names = starDesignations('BRT-0001', stars);
      if (stars.companions.length === 0) {
        single = true;
        expect(names).toEqual(['BRT-0001']);
      } else {
        multiple = true;
        expect(names).toEqual(
          ['A', 'B', 'C'].slice(0, stars.companions.length + 1).map((l) => `BRT-0001 ${l}`),
        );
      }
    }
    expect(single && multiple).toBe(true);
  });

  it('writes Roman numerals', () => {
    expect([1, 2, 3, 4, 5, 8, 9, 12, 14, 40].map(roman)).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VIII',
      'IX',
      'XII',
      'XIV',
      'XL',
    ]);
    expect(() => roman(0)).toThrow();
  });

  it('matches the stored fixture', () => {
    const field = createStarField(galaxySeed, tools, shape);
    const [first] = field.nearest({ x: 0, y: 0 }, 1);
    if (!first) throw new Error('no star');
    const seed = systemSeedFor(galaxySeed, tools, first);
    const stars = generateSystemStars(seed, tools);
    const code = starCode(params, first.id);
    expect({
      codes: ['s-0-0:0-0:0', 's-5-7:12-3:4', 's-11-11:19-19:13'].map((id) => starCode(params, id)),
      system: first.id,
      stars: starDesignations(code, stars),
      bodies: [...bodyDesignations(code, generatePlanetarySystem(seed, tools, stars))],
    }).toMatchSnapshot();
  });
});
