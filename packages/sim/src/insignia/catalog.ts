// The Insignia part catalog (AR-0384, 0120). Every part an Insignia can use: its ID, its layer, a
// name for the builder, and where it comes from:
// - starter: every player has it;
// - earned: unlocked through play (AR-0388), kept on the account for good;
// - store: reserved; none exist until monetization is decided (Q109, 0008).
// Parts are cosmetic only: no rule reads an Insignia. A retired part stays listed (so stored
// Insignias still parse) but reads back as its layer's default (`normalizeInsignia`).
// Changing the catalog is deliberate: bump INSIGNIA_CATALOG_VERSION and update the snapshot test.

import { z } from 'zod';
import { UnlockKeySchema, type UnlockKey } from '../contract/interface.js';

export const INSIGNIA_CATALOG_VERSION = 1;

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

function parts(layer: InsigniaLayer, list: readonly (readonly [string, string])[]): InsigniaPart[] {
  return list.map(([id, name]) => ({ id, layer, name, source: STARTER }));
}

/** The starter catalog: everyone has every part here. Earned parts arrive with AR-0388. */
export const INSIGNIA_PARTS: readonly InsigniaPart[] = [
  ...parts('frame', [
    ['disc', 'Disc'],
    ['double-disc', 'Double disc'],
    ['shield', 'Shield'],
    ['hexagon', 'Hexagon'],
    ['octagon', 'Octagon'],
    ['diamond', 'Diamond'],
    ['chevron', 'Chevron'],
  ]),
  ...parts('field', [
    ['plain', 'Plain'],
    ['split', 'Split'],
    ['quartered', 'Quartered'],
    ['band', 'Band'],
    ['hatch', 'Hatch'],
    ['rings', 'Rings'],
    ['starfield', 'Starfield'],
  ]),
  ...parts('symbol', [
    ['star-four', 'Four-point star'],
    ['star-five', 'Five-point star'],
    ['star-eight', 'Eight-point star'],
    ['comet', 'Comet'],
    ['planet', 'Planet'],
    ['ringed-planet', 'Ringed planet'],
    ['orbit', 'Orbit'],
    ['crescent', 'Crescent'],
    ['sun', 'Sun'],
    ['arrowhead', 'Arrowhead'],
    ['double-chevron', 'Double chevron'],
    ['wings', 'Wings'],
    ['crystal', 'Crystal'],
    ['helix', 'Helix'],
    ['compass', 'Compass'],
    ['gear', 'Gear'],
    ['atom', 'Atom'],
    ['tower', 'Tower'],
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
