import { describe, expect, it } from 'vitest';
import {
  availableParts,
  DEFAULT_INSIGNIA,
  FIRST_SUCCESSION_UNLOCK,
  INSIGNIA_CATALOG_VERSION,
  INSIGNIA_DEFAULT_PARTS,
  INSIGNIA_LAYERS,
  INSIGNIA_PARTS,
  InsigniaPartSchema,
  insigniaProblems,
  InsigniaSchema,
  milestoneUnlockKey,
  normalizeInsignia,
  type Insignia,
  type InsigniaPart,
} from './index.js';

const GALAXY = 'galaxy-0123456789abcdef0123456789abcdef';

const TEST_CATALOG: readonly InsigniaPart[] = [
  ...INSIGNIA_PARTS,
  {
    id: 'laurel',
    layer: 'frame',
    name: 'Laurel',
    source: { kind: 'earned', unlock: 'insignia-laurel', how: 'Found the home world.' },
  },
  { id: 'sold', layer: 'symbol', name: 'Sold', source: { kind: 'store' } },
  { id: 'old', layer: 'symbol', name: 'Old', source: { kind: 'starter' }, retired: true },
];

function insignia(over: Partial<Insignia> = {}): Insignia {
  return { ...DEFAULT_INSIGNIA, ...over };
}

describe('the Insignia part catalog', () => {
  it('is a deliberate list: changing it means bumping the version and this snapshot', () => {
    expect(INSIGNIA_CATALOG_VERSION).toBe(2);
    const byLayer = Object.fromEntries(
      INSIGNIA_LAYERS.map((layer) => [
        layer,
        INSIGNIA_PARTS.filter((p) => p.layer === layer).map((p) => p.id),
      ]),
    );
    expect(byLayer).toMatchInlineSnapshot(`
      {
        "field": [
          "plain",
          "split",
          "band",
          "quartered",
          "rings",
          "hatch",
          "starfield",
        ],
        "frame": [
          "disc",
          "shield",
          "hexagon",
          "double-disc",
          "octagon",
          "chevron",
          "diamond",
        ],
        "succession": [
          "stars-on-banner",
          "leaves-on-branch",
          "notches-on-rim",
        ],
        "symbol": [
          "star-four",
          "star-five",
          "planet",
          "comet",
          "arrowhead",
          "orbit",
          "ringed-planet",
          "crescent",
          "compass",
          "gear",
          "tower",
          "double-chevron",
          "crystal",
          "star-eight",
          "atom",
          "sun",
          "wings",
          "helix",
        ],
      }
    `);
  });

  it('parses and has unique IDs', () => {
    for (const part of INSIGNIA_PARTS) InsigniaPartSchema.parse(part);
    expect(new Set(INSIGNIA_PARTS.map((p) => p.id)).size).toBe(INSIGNIA_PARTS.length);
  });

  it('opens 3 frames, 3 fields and 5 symbols from the start (0121)', () => {
    const starters = (layer: string) =>
      INSIGNIA_PARTS.filter((p) => p.layer === layer && p.source.kind === 'starter').map(
        (p) => p.id,
      );
    expect(starters('frame')).toEqual(['disc', 'shield', 'hexagon']);
    expect(starters('field')).toEqual(['plain', 'split', 'band']);
    expect(starters('symbol')).toEqual(['star-four', 'star-five', 'planet', 'comet', 'arrowhead']);
    expect(starters('succession')).toHaveLength(3);
  });

  it('earns one part per milestone from 2 to 21, and Helix by a first succession (0121)', () => {
    const earned = INSIGNIA_PARTS.flatMap((p) => (p.source.kind === 'earned' ? [p] : []));
    const keys = earned.map((p) => (p.source.kind === 'earned' ? p.source.unlock : ''));
    expect(new Set(keys).size).toBe(keys.length);
    const milestones = Array.from({ length: 20 }, (_, i) => milestoneUnlockKey(i + 2));
    expect([...keys].sort()).toEqual([...milestones, FIRST_SUCCESSION_UNLOCK].sort());
    expect(earned.find((p) => p.id === 'helix')?.source).toMatchObject({
      unlock: FIRST_SUCCESSION_UNLOCK,
    });
    expect(earned.find((p) => p.id === 'wings')?.source).toMatchObject({
      unlock: 'milestone-21',
      how: 'Reach Galactic Empire (milestone 21) with any Commander.',
    });
    for (const part of earned) {
      expect(part.layer).not.toBe('succession');
      if (part.source.kind === 'earned') expect(part.source.how).not.toContain('undefined');
    }
  });

  it('sells nothing until monetization is decided (Q109)', () => {
    expect(INSIGNIA_PARTS.filter((p) => p.source.kind === 'store')).toEqual([]);
  });

  it('has a starter default for every layer', () => {
    for (const layer of INSIGNIA_LAYERS) {
      const part = INSIGNIA_PARTS.find((p) => p.id === INSIGNIA_DEFAULT_PARTS[layer]);
      expect(part?.layer).toBe(layer);
      expect(part?.source.kind).toBe('starter');
    }
  });

  it('lists the parts a player can use: starters and owned earned parts, never store or retired', () => {
    const frames = (owned: string[]) =>
      availableParts('frame', owned, TEST_CATALOG).map((p) => p.id);
    expect(frames([])).not.toContain('laurel');
    expect(frames(['insignia-laurel'])).toContain('laurel');
    const symbols = availableParts('symbol', [], TEST_CATALOG).map((p) => p.id);
    expect(symbols).not.toContain('sold');
    expect(symbols).not.toContain('old');
  });
});

describe('the Insignia', () => {
  it('parses the default and refuses raw colors and unknown fields', () => {
    expect(InsigniaSchema.parse(DEFAULT_INSIGNIA)).toEqual(DEFAULT_INSIGNIA);
    expect(
      InsigniaSchema.safeParse({
        ...DEFAULT_INSIGNIA,
        colors: { ...DEFAULT_INSIGNIA.colors, edge: '#ffcc00' },
      }).success,
    ).toBe(false);
    expect(InsigniaSchema.safeParse({ ...DEFAULT_INSIGNIA, image: 'x.png' }).success).toBe(false);
    expect(InsigniaSchema.safeParse({ ...DEFAULT_INSIGNIA, schemaVersion: 2 }).success).toBe(false);
  });

  it('accepts starter parts and owned earned parts', () => {
    expect(insigniaProblems(insignia({ frame: 'shield', symbol: 'comet' }), [])).toEqual([]);
    expect(
      insigniaProblems(insignia({ frame: 'laurel' }), ['insignia-laurel'], TEST_CATALOG),
    ).toEqual([]);
    expect(
      insigniaProblems(
        insignia({ successionMark: { style: 'leaves-on-branch', galaxyId: GALAXY } }),
        [],
      ),
    ).toEqual([]);
  });

  it('refuses unknown parts, parts on the wrong layer, unowned, store and retired parts', () => {
    const problems = (over: Partial<Insignia>) =>
      insigniaProblems(insignia(over), [], TEST_CATALOG).map((p) => `${p.path}: ${p.message}`);
    expect(problems({ frame: 'castle' })).toEqual(["frame: There's no frame part called castle."]);
    expect(problems({ frame: 'comet' })).toEqual(["frame: There's no frame part called comet."]);
    expect(problems({ frame: 'laurel' })).toEqual([
      "frame: Laurel isn't unlocked yet: Found the home world.",
    ]);
    expect(problems({ symbol: 'sold' })).toEqual(["symbol: Sold isn't available."]);
    expect(problems({ symbol: 'old' })).toEqual(['symbol: Old is no longer available.']);
    expect(problems({ successionMark: { style: 'disc', galaxyId: GALAXY } })).toEqual([
      "successionMark.style: There's no succession part called disc.",
    ]);
  });

  it('reads a retired or missing part back as its layer default, keeping everything else', () => {
    const stored = insignia({
      frame: 'hexagon',
      symbol: 'old',
      field: 'gone',
      successionMark: { style: 'gone-too', galaxyId: GALAXY },
    });
    expect(normalizeInsignia(stored, TEST_CATALOG)).toEqual({
      ...stored,
      symbol: 'star-four',
      field: 'plain',
      successionMark: { style: 'stars-on-banner', galaxyId: GALAXY },
    });
    expect(normalizeInsignia(DEFAULT_INSIGNIA)).toEqual(DEFAULT_INSIGNIA);
  });
});
