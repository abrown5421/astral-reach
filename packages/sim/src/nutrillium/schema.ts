// A Commander's Nutrillium, as stored (AR-0146). Stock is settled at `asOf`: what each behavior has
// decayed to since is worked out in closed form when read (stock.ts), so nothing is stored while
// time passes.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';
import { NutrilliumIdSchema } from './behaviors.js';

/** What happens to unstable byproducts as they arrive (0060 40d: venting can be a standing order). */
export const VentOrderSchema = z.enum([
  /** Keep everything: whatever doesn't fit containment sits outside it, decaying, risking incidents. */
  'keep',
  /** Vent whatever wouldn't fit in containment (the default). */
  'vent-overflow',
  /** Vent every unstable byproduct. */
  'vent-all',
]);
export type VentOrder = z.infer<typeof VentOrderSchema>;

/** Containment added for a while (Anchor lining, AR-0147), gone when it wears out. */
export const LiningSchema = z.strictObject({
  /** The containment it adds, in kg. */
  capacity: z.number().positive(),
  /** When it wears out (epoch ms). */
  until: RealTimestampSchema,
});
export type Lining = z.infer<typeof LiningSchema>;

export const CommanderNutrilliumSchema = z.strictObject({
  /** Each behavior's stock in kg at `asOf`; a missing behavior has none. */
  stock: z.partialRecord(NutrilliumIdSchema, z.number().min(0)),
  /** When the stock was last settled (epoch ms). */
  asOf: RealTimestampSchema,
  /** Containment lining in place (AR-0147). */
  linings: z.array(LiningSchema),
  ventOrder: VentOrderSchema,
});
export type CommanderNutrillium = z.infer<typeof CommanderNutrilliumSchema>;
