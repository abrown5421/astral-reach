import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  allBodies,
  generateBodyPhysics,
  generatePlanetarySystem,
  generateSystemStars,
  type Body,
  type BodyPhysics,
  type SystemStars,
} from '../space/index.js';
import { generateBiosphere, type Biosphere, type LifeConditions } from './biosphere.js';
import { DISPOSITIONS, type Species } from './schemas.js';
import { generateBodySpecies, isSapient, sapienceScore, type SpeciesInput } from './species.js';

const tools = GENERATOR_V1;

interface World {
  readonly seed: ReturnType<typeof tools.seeds.root>;
  readonly stars: SystemStars;
  readonly body: Body;
  readonly physics: BodyPhysics;
  readonly biosphere: Biosphere;
}
const WORLDS: World[] = [];
for (let i = 0; i < 1500; i++) {
  const seed = tools.seeds.root(`species-${i}`);
  const stars = generateSystemStars(seed, tools);
  const planets = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, planets);
  for (const body of allBodies(planets)) {
    const p = physics.get(body.id);
    if (!p) throw new Error(`no physics for ${body.id}`);
    const biosphere = generateBiosphere(seed, tools, body, p);
    if (biosphere.surface || biosphere.space)
      WORLDS.push({ seed, stars, body, physics: p, biosphere });
  }
}
const speciesOf = (w: World, overrides: Partial<SpeciesInput> = {}) =>
  generateBodySpecies(w.seed, tools, {
    stars: w.stars,
    body: w.body,
    conditions: w.physics,
    biosphere: w.biosphere,
    ...overrides,
  });
const ALL: Species[] = WORLDS.flatMap((w) => speciesOf(w));
/** Worlds with animal life big enough to compare. */
const RICH = WORLDS.filter(
  (w) =>
    w.biosphere.surface && !w.biosphere.surface.hardy && w.biosphere.surface.speciesCount >= 10,
);
const animals = (list: Species[]) =>
  list.filter((s) => s.body.massKg !== null && s.body.massKg > 0.01);

/** The same world's species with one condition changed. */
function paired(w: World, change: Partial<LifeConditions>): [Species[], Species[]] {
  const conditions = { ...w.physics, ...change };
  return [speciesOf(w), speciesOf(w, { conditions })];
}

describe('species from physics (AR-0083)', () => {
  it('generates one valid species per biosphere species, producers first', () => {
    for (const w of WORLDS.slice(0, 300)) {
      const list = speciesOf(w);
      const expected =
        (w.biosphere.surface?.speciesCount ?? 0) + (w.biosphere.space?.speciesCount ?? 0);
      expect(list).toHaveLength(expected);
      if (w.biosphere.surface) expect(list[0]?.metabolism.trophicRole).toBe('producer');
      expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
    }
    expect(ALL.length).toBeGreaterThan(5000);
  });

  it('shrinks and strengthens species under heavier gravity, one factor at a time', () => {
    const problems: string[] = [];
    for (const w of RICH.slice(0, 60)) {
      const [light, heavy] = paired(w, { gravity: w.physics.gravity * 3 });
      light.forEach((a, i) => {
        const b = heavy[i];
        if (!b || a.body.lengthMeters === null || b.body.lengthMeters === null) return;
        if (a.biochemistry !== b.biochemistry) return;
        if (b.body.lengthMeters >= a.body.lengthMeters) problems.push(`${a.id}: not shorter`);
        if (a.metabolism.trophicRole !== 'producer' && b.body.strength < a.body.strength) {
          problems.push(`${a.id}: weaker under heavier gravity`);
        }
        if (b.body.speed > a.body.speed) problems.push(`${a.id}: faster under heavier gravity`);
        if (b.tolerance.gravityG.min <= a.tolerance.gravityG.min)
          problems.push(`${a.id}: gravity range`);
      });
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('follows temperature, radiation and starlight', () => {
    const problems: string[] = [];
    for (const w of RICH.slice(0, 60)) {
      const [cool, warm] = paired(w, { temperature: w.physics.temperature + 40 });
      const [calm, hot] = paired(w, { radiation: w.physics.radiation + 10 });
      cool.forEach((a, i) => {
        const b = warm[i];
        if (b && b.tolerance.temperatureKelvin.min <= a.tolerance.temperatureKelvin.min) {
          problems.push(`${a.id}: temperature range doesn't follow the world`);
        }
      });
      calm.forEach((a, i) => {
        const b = hot[i];
        if (!b || a.biochemistry !== b.biochemistry || a.metabolism.trophicRole === 'producer')
          return;
        if (b.body.durability < a.body.durability) problems.push(`${a.id}: frailer in radiation`);
        if (!b.body.senses.includes('radiation')) problems.push(`${a.id}: no radiation sense`);
      });
    }
    expect(problems.slice(0, 10)).toEqual([]);
    // Dim red stars give infrared eyes; hot blue-white ones ultraviolet.
    const red = WORLDS.find((w) => w.stars.primary.temperature < 4000 && w.biosphere.surface);
    if (red) {
      const seeing = speciesOf(red).filter((s) => s.habitat === 'land');
      expect(seeing.every((s) => !s.body.senses.includes('sight'))).toBe(true);
    }
  });

  it('makes life that is not human-shaped where conditions allow', () => {
    const chemistries = new Set(ALL.map((s) => s.biochemistry));
    for (const c of [
      'carbon-water',
      'carbon-ammonia',
      'carbon-methane',
      'silicon',
      'synthetic',
      'energy',
    ]) {
      expect(chemistries.has(c as Species['biochemistry'])).toBe(true);
    }
    const forms = new Set(ALL.map((s) => s.form));
    for (const f of ['individual', 'colonial', 'collective', 'distributed']) {
      expect(forms.has(f as Species['form'])).toBe(true);
    }
    const energy = ALL.filter((s) => s.biochemistry === 'energy');
    expect(energy.every((s) => s.body.massKg === null && s.body.plan === 'formless')).toBe(true);
  });

  it('gives every UL a disposition, a threat and hunting flags', () => {
    const ul = ALL.filter((s) => s.unclassified !== null);
    expect(ul).toHaveLength(ALL.length);
    const dispositions = new Set(ul.map((s) => s.unclassified?.disposition));
    for (const d of DISPOSITIONS) expect(dispositions.has(d)).toBe(true);
    const hostile = ul.filter((s) => s.unclassified?.disposition === 'hostile').length / ul.length;
    expect(hostile).toBeGreaterThan(0.03);
    expect(hostile).toBeLessThan(0.4);
    expect(ALL.some((s) => s.harvest.huntable && s.harvest.edible)).toBe(true);
    const problems = ALL.filter(
      (s) =>
        (s.harvest.edible && (!s.harvest.huntable || s.biochemistry !== 'carbon-water')) ||
        (!s.harvest.edible && s.harvest.nutrition > 0),
    ).map((s) => s.id);
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('derives sapience from several traits: wild life never has it, founders always do', () => {
    expect(ALL.filter((s) => isSapient(s.cognition)).map((s) => s.id)).toEqual([]);
    let hiveFounders = 0;
    for (const w of RICH.slice(0, 200)) {
      const [founder, ...rest] = speciesOf(w, { enclaveHome: true });
      if (!founder) continue;
      expect(isSapient(founder.cognition)).toBe(true);
      expect(founder.unclassified).toBeNull();
      expect(founder.harvest.huntable).toBe(false);
      expect(rest.every((s) => !isSapient(s.cognition))).toBe(true);
      if (founder.form === 'collective') {
        hiveFounders++;
        expect(founder.cognition.individualIntelligence).toBeLessThan(60);
      }
    }
    expect(hiveFounders).toBeGreaterThan(0);
    // One lagging trait is enough to fall short, however bright the rest.
    const bright = {
      individualIntelligence: 95,
      collectiveIntelligence: 40,
      selfAwareness: 95,
      abstractThought: 95,
      toolUse: 10,
      languageComplexity: 95,
    };
    expect(sapienceScore(bright)).toBeGreaterThan(60);
    expect(isSapient(bright)).toBe(false);
    expect(isSapient({ ...bright, toolUse: 70 })).toBe(true);
  });

  it('spreads species over roles and sizes', () => {
    const living = animals(ALL);
    const roles = new Map<string, number>();
    for (const s of living)
      roles.set(s.metabolism.trophicRole, (roles.get(s.metabolism.trophicRole) ?? 0) + 1);
    for (const role of ['grazer', 'omnivore', 'predator', 'scavenger']) {
      expect((roles.get(role) ?? 0) / living.length).toBeGreaterThan(0.05);
    }
    const masses = living.map((s) => s.body.massKg ?? 0);
    expect(Math.min(...masses)).toBeLessThan(1);
    expect(Math.max(...masses)).toBeGreaterThan(1000);
  });

  it('is deterministic and produces known species for known seeds', () => {
    const w = RICH[0];
    if (!w) throw new Error('no rich world');
    expect(speciesOf(w)).toEqual(speciesOf(w));
    expect(() =>
      speciesOf(w, { body: WORLDS.find((x) => x.body.id !== w.body.id)?.body ?? w.body }),
    ).toThrow();
    expect(speciesOf(w).slice(0, 3)).toMatchSnapshot();
  });
});
