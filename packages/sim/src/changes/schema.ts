// Stored change records (AR-0008). Kept apart from overlay.ts so galaxy/state.ts can use these
// schemas without an import cycle.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';

/**
 * A stable path to a generated entity: `kind:id` segments joined by `/`, from the galaxy down,
 * e.g. `sector:s-0/system:sys-17/body:b-3`.
 */
export const EntityPathSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*:[a-zA-Z0-9-]+(\/[a-z][a-z0-9-]*:[a-zA-Z0-9-]+)*$/,
    'An entity path is kind:id segments joined by /.',
  );
export type EntityPath = z.infer<typeof EntityPathSchema>;

/** Builds an entity path from `[kind, id]` pairs. */
export function entityPath(
  ...segments: readonly (readonly [kind: string, id: string])[]
): EntityPath {
  return EntityPathSchema.parse(segments.map(([kind, id]) => `${kind}:${id}`).join('/'));
}

/** A stored change to one entity. */
export const ChangeSchema = z.object({
  id: z.string().regex(/^change-\d+$/),
  entity: EntityPathSchema,
  kind: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
  data: z.unknown(),
  /** The galaxy sequence number when the change was made: the order changes apply in. */
  sequence: z.number().int().min(0),
  /** Real time the change was made (epoch ms). */
  at: RealTimestampSchema,
});
export type Change = z.infer<typeof ChangeSchema>;

/** Changes indexed by entity path, each list in sequence order. Stored in GalaxyState.changes. */
export const ChangeIndexSchema = z.record(EntityPathSchema, z.array(ChangeSchema));
export type ChangeIndex = z.infer<typeof ChangeIndexSchema>;
