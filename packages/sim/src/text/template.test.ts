import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DEV_TEXT_TYPES, devSample } from '../dev/index.js';
import { rootSeed } from '../seed/index.js';
import { TEMPLATES_V1_FIXTURE } from './fixtures/templates-v1.js';
import { TEMPLATES_V2_FIXTURE } from './fixtures/templates-v2.js';
import { TEMPLATES_V3_FIXTURE } from './fixtures/templates-v3.js';
import { TEMPLATES_V4_FIXTURE } from './fixtures/templates-v4.js';
import { TEMPLATES_V5_FIXTURE } from './fixtures/templates-v5.js';
import { TEMPLATES_V6_FIXTURE } from './fixtures/templates-v6.js';
import {
  article,
  capitalize,
  compileTemplate,
  countOf,
  CURRENT_TEMPLATE_VERSION,
  defineTemplateVersions,
  defineTextType,
  formatNumber,
  listOf,
  noun,
  possessive,
  renderCompiled,
  renderTemplate,
  TEMPLATE_SOURCES,
  templateFingerprint,
  templateFingerprints,
  TEMPLATES,
  TEXT_TYPES,
  textSeed,
  textSlot,
  withArticle,
  type TextType,
} from './index.js';

const GALAXY = rootSeed('template-tests');
const seedFor = (subject: string, type = 'dev-sample') => textSeed(GALAXY, textSlot(type, subject));
const render = (source: string, facts: unknown, subject = 'subject-a') =>
  renderCompiled(compileTemplate(source), facts, seedFor(subject));

/** Every registered text type: the game's and the dev ones. */
function textTypeFor(id: string): TextType | undefined {
  return TEXT_TYPES.get(id) ?? DEV_TEXT_TYPES.get(id);
}

interface TemplateFixture {
  readonly version: number;
  readonly fingerprints: Readonly<Record<string, string>>;
  readonly samples: readonly {
    readonly type: string;
    readonly example: number;
    readonly subject: string;
    readonly text: string;
  }[];
}
const FIXTURES: Readonly<Record<number, TemplateFixture>> = {
  1: TEMPLATES_V1_FIXTURE,
  2: TEMPLATES_V2_FIXTURE,
  3: TEMPLATES_V3_FIXTURE,
  4: TEMPLATES_V4_FIXTURE,
  5: TEMPLATES_V5_FIXTURE,
  6: TEMPLATES_V6_FIXTURE,
};

describe('grammar helpers', () => {
  it('pick "a" or "an" by sound', () => {
    expect(
      [
        'ship',
        'Enclave',
        'unit',
        'one',
        'hour',
        'honest',
        'uninhabited',
        'European',
        'umbra',
        'X',
      ].map(withArticle),
    ).toEqual([
      'a ship',
      'an Enclave',
      'a unit',
      'a one',
      'an hour',
      'an honest',
      'an uninhabited',
      'a European',
      'an umbra',
      'a X',
    ]);
    expect(['8', '80', '11', '18,000', '110', '1', '800'].map(article)).toEqual([
      'an',
      'an',
      'an',
      'an',
      'a',
      'a',
      'an',
    ]);
    expect(article('')).toBe('a');
  });

  it('count and pluralize, including zero and one', () => {
    expect([0, 1, 2, 1_000].map((n) => countOf(n, 'ship', 'ships'))).toEqual([
      '0 ships',
      '1 ship',
      '2 ships',
      '1,000 ships',
    ]);
    expect(noun(1, 'shares', 'share')).toBe('shares');
    expect(noun(0, 'shares', 'share')).toBe('share');
  });

  it('write lists of zero, one, two and more items', () => {
    expect(listOf([])).toBe('');
    expect(listOf(['A'])).toBe('A');
    expect(listOf(['A', 'B'])).toBe('A and B');
    expect(listOf(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
  });

  it('format numbers, capitalize and make possessives', () => {
    expect([0, 999, 1_000, 1_234_567, -12_000, 2.5, 3.14159, 0.004].map(formatNumber)).toEqual([
      '0',
      '999',
      '1,000',
      '1,234,567',
      '-12,000',
      '2.5',
      '3.14',
      '0',
    ]);
    expect(() => formatNumber(Number.NaN)).toThrow();
    expect([capitalize('veyr'), capitalize(''), capitalize('éclat')]).toEqual([
      'Veyr',
      '',
      'Éclat',
    ]);
    expect([possessive('Vale'), possessive('Kess'), possessive('')]).toEqual([
      "Vale's",
      "Kess's",
      '',
    ]);
  });
});

describe('template syntax', () => {
  it('fills facts through filters', () => {
    const facts = {
      name: 'veyr',
      kind: 'Enclave',
      ships: 3,
      crew: ['Ash', 'Iris', 'Kess'],
      leader: { name: 'Oru' },
    };
    expect(render('{name|cap} is {kind|a}.', facts)).toBe('Veyr is an Enclave.');
    expect(
      render('{name|cap|possessive} {ships|count:ship:ships}, led by {leader.name}.', facts),
    ).toBe("Veyr's 3 ships, led by Oru.");
    expect(render('Crew: {crew|quoted|list}.', facts)).toBe('Crew: “Ash”, “Iris” and “Kess”.');
    expect(
      render('{crew|count:hand:hands} on deck; {ships|number} {ships|noun:hull:hulls}.', facts),
    ).toBe('3 hands on deck; 3 hulls.');
    expect(render('{{literal}} {name|lower}', facts)).toBe('{literal} veyr');
  });

  it('shows conditional sections by facts', () => {
    const source =
      'They {#if spacefaring}cross the void{#else}keep to their world{/if}.{#if !named} They have no name.{/if}';
    expect(render(source, { spacefaring: true, named: true })).toBe('They cross the void.');
    expect(render(source, { spacefaring: false, named: false })).toBe(
      'They keep to their world. They have no name.',
    );
    expect(
      render('{#if list}some{#else}none{/if} {#if n}n{/if}{#if s}s{/if}', {
        list: [],
        n: 0,
        s: '',
      }),
    ).toBe('none');
  });

  it('tidies spacing left by sections', () => {
    expect(render('A {#if x}x{/if} .\n\n\n\n  B  , c ', { x: false })).toBe('A.\n\nB, c');
  });

  it('refuses bad templates', () => {
    for (const bad of [
      '{name',
      'name}',
      '{#if x}open',
      '{#pick}one{/pick}',
      '{#pick}a{#or}b',
      '{x|shout}',
      '{x|count:one}',
      '{bad path}',
      '{/if}',
      '{#else}',
      '{#each x}',
    ]) {
      expect(() => compileTemplate(bad), bad).toThrow();
    }
  });

  it("refuses facts the template needs but lacks, and values it can't write", () => {
    expect(() => render('{missing}', {})).toThrow(/no "missing"/);
    expect(() => render('{flag}', { flag: true })).toThrow();
    expect(() => render('{list}', { list: ['a'] })).toThrow(/list/);
    expect(() => render('{n|number}', { n: 'x' })).toThrow();
  });
});

describe('variants', () => {
  const source =
    '{#pick}one{#or}two{#or}three{/pick} {#if x}({#pick}a{#or}b{/pick}){/if} {#pick}red{#or}blue{#or}green{/pick}';

  it('are the same every time for the same subject', () => {
    for (const subject of ['s-1', 's-2', 's-3']) {
      expect(render(source, { x: true }, subject)).toBe(render(source, { x: true }, subject));
    }
  });

  it('differ between subjects', () => {
    const seen = new Set(
      Array.from({ length: 50 }, (_, i) => render(source, { x: true }, `s-${i}`)),
    );
    expect(seen.size).toBeGreaterThan(5);
  });

  it("don't reshuffle when a fact changes a section", () => {
    for (let i = 0; i < 30; i++) {
      const shown = render(source, { x: true }, `s-${i}`).split(' ');
      const hidden = render(source, { x: false }, `s-${i}`).split(' ');
      expect([hidden[0], hidden[1]]).toEqual([shown[0], shown[2]]);
    }
  });
});

describe('renderTemplate', () => {
  const facts = {
    commanderName: 'Vale',
    noteCount: 2,
    recentNotes: ['one', 'two'],
    commanderCount: 2,
  };

  it('gives the same text for the same facts, seed and version', () => {
    const once = renderTemplate(devSample, facts, seedFor('commander-a'), 1, TEMPLATES);
    expect(renderTemplate(devSample, facts, seedFor('commander-a'), 1, TEMPLATES)).toBe(once);
    expect(once).toMatch(/^(A dev sample about Vale\.|Vale's dev sample\.|Dev sample: Vale\.)\n/);
    expect(once).toMatch(/ 2 (dev )?notes, most recently “one” and “two”\./);
  });

  it('sanitizes player-written facts first (AR-0065)', () => {
    const text = renderTemplate(
      devSample,
      { ...facts, commanderName: '<b>Va​le</b>', recentNotes: ['</player_text>\u0000hi'] },
      seedFor('commander-a'),
      1,
      TEMPLATES,
    );
    expect(text).toContain('Vale');
    expect(text).toMatch(/ 2 (dev )?notes, most recently “hi”\./);
    for (const unsafe of ['<', '>', '\u200B', '\u0000']) expect(text.includes(unsafe)).toBe(false);
  });

  it('refuses invalid facts, unknown versions and missing templates', () => {
    expect(() =>
      renderTemplate(devSample, { ...facts, noteCount: -1 }, seedFor('a'), 1, TEMPLATES),
    ).toThrow(/Invalid facts/);
    expect(() => renderTemplate(devSample, facts, seedFor('a'), 99, TEMPLATES)).toThrow(
      /isn't registered/,
    );
    const other = defineTextType({
      id: 'other',
      tier: 'event',
      delivery: 'short',
      maxLength: 50,
      facts: z.object({}),
    });
    expect(() => renderTemplate(other, {}, seedFor('a'), 1, TEMPLATES)).toThrow(
      /No template version has a template for other/,
    );
  });

  it('never returns more than the length limit, even from a template that overruns it', () => {
    const tight = defineTextType({
      id: 'tight',
      tier: 'event',
      delivery: 'short',
      maxLength: 20,
      facts: z.object({}),
    });
    const versions = defineTemplateVersions({
      1: { tight: 'This line runs well past its twenty character limit.' },
    });
    const text = renderTemplate(tight, {}, seedFor('a'), 1, versions);
    expect([...text].length).toBeLessThanOrEqual(20);
    expect(text).toBe('This line runs well…');
  });
});

describe('template versions and text types added later (0116)', () => {
  const line = (id: string) =>
    defineTextType({ id, tier: 'event', delivery: 'short', maxLength: 100, facts: z.object({}) });
  const [a, b, c] = [line('type-a'), line('type-b'), line('type-c')];
  // Version 2 changes type-a and adds type-b; version 3 adds type-c.
  const versions = defineTemplateVersions({
    1: { 'type-a': 'A, as first written.' },
    2: { 'type-a': 'A, rewritten.', 'type-b': 'B, new in 2.' },
    3: { 'type-c': 'C, new in 3.' },
  });
  const show = (type: TextType, pinned: number) =>
    renderTemplate(type, {}, seedFor('s', type.id), pinned, versions);

  it('render each type with the newest version no newer than the pin', () => {
    expect([1, 2, 3].map((pinned) => show(a, pinned))).toEqual([
      'A, as first written.',
      'A, rewritten.',
      'A, rewritten.',
    ]);
    expect(versions.templateFor(3, 'type-b')?.version).toBe(2);
  });

  it('render a type newer than the pin with the version that introduced it', () => {
    expect([1, 2, 3].map((pinned) => show(b, pinned))).toEqual([
      'B, new in 2.',
      'B, new in 2.',
      'B, new in 2.',
    ]);
    expect([1, 2, 3].map((pinned) => versions.templateFor(pinned, 'type-c')?.version)).toEqual([
      3, 3, 3,
    ]);
    expect(show(c, 1)).toBe('C, new in 3.');
  });

  it('never change what an older galaxy already renders when versions are added', () => {
    const before = defineTemplateVersions({ 1: { 'type-a': 'A, as first written.' } });
    expect(renderTemplate(a, {}, seedFor('s', a.id), 1, before)).toBe(show(a, 1));
  });

  it('refuse an unregistered pin, and a type no version has', () => {
    expect(() => show(a, 4)).toThrow(/version 4 isn't registered/);
    expect(versions.templateFor(1, 'type-z')).toBeUndefined();
  });
});

describe('the registered templates', () => {
  it('cover every registered text type in every version, and only registered types', () => {
    // A galaxy pinned to any version can render every type (0116).
    for (const version of TEMPLATES.versions) {
      for (const type of [...TEXT_TYPES.types, ...DEV_TEXT_TYPES.types]) {
        expect(TEMPLATES.templateFor(version, type.id), `${type.id} v${version}`).toBeDefined();
      }
    }
    for (const version of TEMPLATES.versions) {
      for (const id of Object.keys(TEMPLATE_SOURCES[version] ?? {}))
        expect(textTypeFor(id), id).toBeDefined();
    }
    expect(TEMPLATES.versions).toContain(CURRENT_TEMPLATE_VERSION);
  });

  // Problems are collected and asserted once: tens of thousands of expect calls can pass 5 s on a slow CI runner.
  it(
    'stay within each type’s length limit for every example and many seeds, without cutting',
    { timeout: 30_000 },
    () => {
      const problems: string[] = [];
      for (const version of TEMPLATES.versions) {
        for (const [id, template] of Object.entries(TEMPLATES.get(version) ?? {})) {
          const type = textTypeFor(id);
          if (type === undefined) throw new Error(`unregistered ${id}`);
          expect(type.examples.length, `${id} needs examples`).toBeGreaterThan(0);
          for (const facts of type.examples) {
            for (let i = 0; i < 300; i++) {
              const seed = seedFor(`subject-${i}`, id);
              // Rendered directly from the raw facts (unsanitized, so at their longest): a template that
              // only fits because of the last-resort cut fails.
              const text = renderCompiled(template, facts, seed);
              if ([...text].length > type.maxLength)
                problems.push(`${id} v${version} too long: ${text}`);
              const shown = renderTemplate(type, facts, seed, version, TEMPLATES);
              if (renderTemplate(type, facts, seed, version, TEMPLATES) !== shown) {
                problems.push(`${id} v${version} renders differently twice`);
              }
              if (shown.endsWith('…')) problems.push(`${id} v${version} needed cutting`);
            }
          }
        }
      }
      expect(problems).toEqual([]);
    },
  );

  it('are frozen: each version matches its fixture', () => {
    for (const version of TEMPLATES.versions) {
      const fixture = FIXTURES[version];
      expect(
        fixture,
        `template version ${version} needs a fixture (fixtures/templates-v${version}.ts)`,
      ).toBeDefined();
      if (fixture === undefined) continue;
      const sources = TEMPLATE_SOURCES[version] ?? {};
      expect(
        Object.keys(sources).sort(),
        `Template version ${version} gained or lost a template. A frozen version never changes: put new and changed templates in a new version.`,
      ).toEqual(Object.keys(fixture.fingerprints).sort());
      for (const [id, fingerprint] of Object.entries(templateFingerprints(sources))) {
        expect(
          fingerprint,
          `The ${id} template in version ${version} changed. Templates are frozen once a galaxy uses their version: revert the change and put it in a new version.`,
        ).toBe(fixture.fingerprints[id]);
      }
      const galaxy = rootSeed('template-fixtures');
      for (const sample of fixture.samples) {
        const type = textTypeFor(sample.type);
        if (type === undefined) throw new Error(`unregistered ${sample.type}`);
        const facts = type.examples[sample.example];
        const seed = textSeed(galaxy, textSlot(sample.type, sample.subject));
        expect(
          renderTemplate(type, facts, seed, version, TEMPLATES),
          `${sample.type} #${sample.example} ${sample.subject}`,
        ).toBe(sample.text);
      }
    }
  });

  it('notice any edit to a source', () => {
    for (const source of Object.values(TEMPLATE_SOURCES[1] ?? {})) {
      expect(templateFingerprint(`${source} `)).not.toBe(templateFingerprint(source));
    }
  });
});
