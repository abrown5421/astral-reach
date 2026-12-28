// The Insignia part catalog (AR-0384, 0120; unlocks AR-0391, 0121). Every part an Insignia can use: its ID, its layer, a
// name for the builder, and where it comes from:
// - starter: every player has it;
// - earned: unlocked through play (AR-0388), kept on the account for good;
// - store: reserved; none exist until monetization is decided (Q109, 0008).
// Parts are cosmetic only: no rule reads an Insignia. A retired part stays listed (so stored
// Insignias still parse) but reads back as its layer's default (`normalizeInsignia`).
// Changing the catalog is deliberate: bump INSIGNIA_CATALOG_VERSION and update the snapshot test.

import { z } from 'zod';
import { UnlockKeySchema, type UnlockKey } from '../contract/interface.js';

export const INSIGNIA_CATALOG_VERSION = 2;

/** The layers, drawn back to front: field, frame edge, symbol, Succession Mark. */
export const INSIGNIA_LAYERS = ['frame', 'field', 'symbol', 'succession'] as const;
export const InsigniaLayerSchema = z.enum(INSIGNIA_LAYERS);
export type InsigniaLayer = z.infer<typeof InsigniaLayerSchema>;

export const InsigniaPartIdSchema = z
  .string()
  .max(60)
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'A part ID is kebab case.');
export type InsigniaPartId = z.infer<typeof InsigniaPartIdSchema>;

export const InsigniaPartSourceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('starter') }),
  z.strictObject({
    kind: z.literal('earned'),
    unlock: UnlockKeySchema,
    /** How it's earned, for the builder's locked parts. */
    how: z.string().min(1).max(200),
  }),
  z.strictObject({ kind: z.literal('store') }),
]);
export type InsigniaPartSource = z.infer<typeof InsigniaPartSourceSchema>;

export const InsigniaPartSchema = z.strictObject({
  id: InsigniaPartIdSchema,
  layer: InsigniaLayerSchema,
  name: z.string().min(1).max(60),
  source: InsigniaPartSourceSchema,
  retired: z.boolean().optional(),
});
export type InsigniaPart = z.infer<typeof InsigniaPartSchema>;

const STARTER = { kind: 'starter' } as const;

/** Milestone names for the earned parts' "how" text ([milestones](docs/lore/mechanics/milestones.md); names working). */
const MILESTONE_NAMES: Readonly<Record<number, string>> = {
  2: 'Survey',
  3: 'Landfall',
  4: 'Settlement',
  5: 'Small Colony',
  6: 'Outpost',
  7: 'Colony',
  8: 'Township',
  9: 'Planetary Society',
  10: 'Interstellar Colony',
  11: 'System Network',
  12: 'Stellar Nation',
  13: 'Multi-System Nation',
  14: 'Sector Presence',
  15: 'Sector Power',
  16: 'Regional Power',
  17: 'Galactic Presence',
  18: 'Galactic Power',
  19: 'Great Power',
  20: 'Ascendancy',
  21: 'Galactic Empire',
};

/** The unlock key for reaching a milestone with any of the account's Commanders (0121). */
export function milestoneUnlockKey(milestone: number): UnlockKey {
  return `milestone-${milestone}`;
}

/** The unlock key for a first successor taking command (0121). */
export const FIRST_SUCCESSION_UNLOCK: UnlockKey = 'first-succession';

/** How a part is earned: at a milestone, by a first succession, or a starter part. */
type Earn = number | 'succession' | undefined;

function source(earn: Earn): InsigniaPartSource {
  if (earn === undefined) return STARTER;
  if (earn === 'succession') {
    return {
      kind: 'earned',
      unlock: FIRST_SUCCESSION_UNLOCK,
      how: 'Have a successor take command after one of your Commanders.',
    };
  }
  return {
    kind: 'earned',
    unlock: milestoneUnlockKey(earn),
    how: `Reach ${MILESTONE_NAMES[earn] ?? `milestone ${earn}`} (milestone ${earn}) with any Commander.`,
  };
}

function parts(
  layer: InsigniaLayer,
  list: readonly (readonly [string, string, Earn?])[],
): InsigniaPart[] {
  return list.map(([id, name, earn]) => ({ id, layer, name, source: source(earn) }));
}

/**
 * The catalog (0121): every color and 3 frames, 3 fields and 5 symbols are open from the start;
 * every other part is earned, one per milestone from 2 to 21, and Helix by a first succession.
 * Listed starter parts first, then in the order they're earned.
 */
export const INSIGNIA_PARTS: readonly InsigniaPart[] = [
  ...parts('frame', [
    ['disc', 'Disc'],
    ['shield', 'Shield'],
    ['hexagon', 'Hexagon'],
    ['double-disc', 'Double disc', 3],
    ['octagon', 'Octagon', 6],
    ['chevron', 'Chevron', 10],
    ['diamond', 'Diamond', 16],
  ]),
  ...parts('field', [
    ['plain', 'Plain'],
    ['split', 'Split'],
    ['band', 'Band'],
    ['quartered', 'Quartered', 4],
    ['rings', 'Rings', 7],
    ['hatch', 'Hatch', 12],
    ['starfield', 'Starfield', 17],
  ]),
  ...parts('symbol', [
    ['star-four', 'Four-point star'],
    ['star-five', 'Five-point star'],
    ['planet', 'Planet'],
    ['comet', 'Comet'],
    ['arrowhead', 'Arrowhead'],
    ['orbit', 'Orbit', 2],
    ['ringed-planet', 'Ringed planet', 5],
    ['crescent', 'Crescent', 8],
    ['compass', 'Compass', 9],
    ['gear', 'Gear', 11],
    ['tower', 'Tower', 13],
    ['double-chevron', 'Double chevron', 14],
    ['crystal', 'Crystal', 15],
    ['star-eight', 'Eight-point star', 18],
    ['atom', 'Atom', 19],
    ['sun', 'Sun', 20],
    ['wings', 'Wings', 21],
    ['helix', 'Helix', 'succession'],
  ]),
  ...parts('succession', [
    ['stars-on-banner', 'Stars on a banner'],
    ['leaves-on-branch', 'Leaves on a branch'],
    ['notches-on-rim', 'Notches on the rim'],
  ]),
];

/** Each layer's default part: what a missing or retired part reads back as. */
export const INSIGNIA_DEFAULT_PARTS: Readonly<Record<InsigniaLayer, InsigniaPartId>> = {
  frame: 'disc',
  field: 'plain',
  symbol: 'star-four',
  succession: 'stars-on-banner',
};

/** The parts of one layer a player can use: starter parts plus the earned parts they own. */
export function availableParts(
  layer: InsigniaLayer,
  owned: readonly UnlockKey[],
  catalog: readonly InsigniaPart[] = INSIGNIA_PARTS,
): InsigniaPart[] {
  return catalog.filter(
    (part) => part.layer === layer && part.retired !== true && partOwned(part, owned),
  );
}

/** Whether a player owning these unlock keys may use the part. */
export function partOwned(part: InsigniaPart, owned: readonly UnlockKey[]): boolean {
  if (part.source.kind === 'starter') return true;
  if (part.source.kind === 'earned') return owned.includes(part.source.unlock);
  // Store parts: none can be owned until a store exists (Q109).
  return false;
}
