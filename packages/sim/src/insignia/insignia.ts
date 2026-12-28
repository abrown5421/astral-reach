// The Insignia (AR-0384, 0120): the player's avatar, stored on the account. Layers of parts from the
// catalog, colors from the palette, and an optional Succession Mark following one of the player's
// lines of Commanders (one per galaxy). Absent means the initials form.

import { z } from 'zod';
import { UnlockKeySchema, type UnlockKey } from '../contract/interface.js';
import { GalaxyIdSchema } from '../galaxy/state.js';
import {
  INSIGNIA_DEFAULT_PARTS,
  INSIGNIA_PARTS,
  InsigniaPartIdSchema,
  partOwned,
  type InsigniaLayer,
  type InsigniaPart,
} from './catalog.js';
import { INSIGNIA_COLORS, InsigniaColorSchema, type InsigniaColor } from './palette.js';

export const INSIGNIA_SCHEMA_VERSION = 1;

/** Which color goes where: the field, its pattern, the symbol and the frame's edge. */
export const InsigniaColorsSchema = z.strictObject({
  field: InsigniaColorSchema,
  pattern: InsigniaColorSchema,
  symbol: InsigniaColorSchema,
  edge: InsigniaColorSchema,
});
export type InsigniaColors = z.infer<typeof InsigniaColorsSchema>;

/** The optional Succession Mark: its style and the galaxy whose line of Commanders it counts. */
export const SuccessionMarkSchema = z.strictObject({
  style: InsigniaPartIdSchema,
  galaxyId: GalaxyIdSchema,
});
export type SuccessionMark = z.infer<typeof SuccessionMarkSchema>;

export const InsigniaSchema = z.strictObject({
  schemaVersion: z.literal(INSIGNIA_SCHEMA_VERSION),
  frame: InsigniaPartIdSchema,
  field: InsigniaPartIdSchema,
  symbol: InsigniaPartIdSchema,
  colors: InsigniaColorsSchema,
  successionMark: SuccessionMarkSchema.nullable(),
});
export type Insignia = z.infer<typeof InsigniaSchema>;

/** The colors of a fresh Insignia: a dark field, a steel pattern, a silver symbol, a gold edge. */
export const DEFAULT_INSIGNIA_COLORS: InsigniaColors = {
  field: 'vacuum-850',
  pattern: 'steel-700',
  symbol: 'steel-200',
  edge: 'gold-300',
};

/** Where the builder starts. */
export const DEFAULT_INSIGNIA: Insignia = {
  schemaVersion: INSIGNIA_SCHEMA_VERSION,
  frame: INSIGNIA_DEFAULT_PARTS.frame,
  field: INSIGNIA_DEFAULT_PARTS.field,
  symbol: INSIGNIA_DEFAULT_PARTS.symbol,
  colors: DEFAULT_INSIGNIA_COLORS,
  successionMark: null,
};

/** The Insignia unlocks an account holds: earned part keys (AR-0388). */
export const InsigniaUnlocksSchema = z.array(UnlockKeySchema);

export interface InsigniaProblem {
  /** Where, as the builder names fields: `frame`, `colors.edge`, `successionMark.style`. */
  readonly path: string;
  readonly message: string;
}

function findPart(id: string, catalog: readonly InsigniaPart[]): InsigniaPart | undefined {
  return catalog.find((part) => part.id === id);
}

/**
 * What's wrong with an Insignia a player wants to save, or nothing: each part exists, belongs to
 * its layer, isn't retired, and is a starter part or one the player owns. Colors are checked by
 * the schema. Whether the Succession Mark's galaxy is one of the player's is the API's check.
 */
export function insigniaProblems(
  insignia: Insignia,
  owned: readonly UnlockKey[],
  catalog: readonly InsigniaPart[] = INSIGNIA_PARTS,
): InsigniaProblem[] {
  const problems: InsigniaProblem[] = [];
  const check = (path: string, layer: InsigniaLayer, id: string) => {
    const part = findPart(id, catalog);
    if (part === undefined || part.layer !== layer) {
      problems.push({ path, message: `There's no ${layer} part called ${id}.` });
    } else if (part.retired === true) {
      problems.push({ path, message: `${part.name} is no longer available.` });
    } else if (!partOwned(part, owned)) {
      problems.push({
        path,
        message:
          part.source.kind === 'earned'
            ? `${part.name} isn't unlocked yet: ${part.source.how}`
            : `${part.name} isn't available.`,
      });
    }
  };
  check('frame', 'frame', insignia.frame);
  check('field', 'field', insignia.field);
  check('symbol', 'symbol', insignia.symbol);
  if (insignia.successionMark !== null) {
    check('successionMark.style', 'succession', insignia.successionMark.style);
  }
  return problems;
}

/**
 * An Insignia as read back: a missing or retired part becomes its layer's default and an unknown
 * color its slot's default, so a stored Insignia always draws (architecture rule 9). Ownership
 * isn't rechecked here: a part, once saved, stays.
 */
export function normalizeInsignia(
  insignia: Insignia,
  catalog: readonly InsigniaPart[] = INSIGNIA_PARTS,
): Insignia {
  const part = (layer: InsigniaLayer, id: string) => {
    const found = findPart(id, catalog);
    return found === undefined || found.layer !== layer || found.retired === true
      ? INSIGNIA_DEFAULT_PARTS[layer]
      : id;
  };
  const color = (slot: keyof InsigniaColors): InsigniaColor =>
    (INSIGNIA_COLORS as readonly string[]).includes(insignia.colors[slot])
      ? insignia.colors[slot]
      : DEFAULT_INSIGNIA_COLORS[slot];
  return {
    schemaVersion: INSIGNIA_SCHEMA_VERSION,
    frame: part('frame', insignia.frame),
    field: part('field', insignia.field),
    symbol: part('symbol', insignia.symbol),
    colors: {
      field: color('field'),
      pattern: color('pattern'),
      symbol: color('symbol'),
      edge: color('edge'),
    },
    successionMark:
      insignia.successionMark === null
        ? null
        : { ...insignia.successionMark, style: part('succession', insignia.successionMark.style) },
  };
}
