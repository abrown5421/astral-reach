// The Nutrillium view part (AR-0146): each behavior's stock now, what containment holds, what sits
// outside it decaying, and the vent order. Amounts are worked out at the view's time.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { GameDurationSchema } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart } from '../views/index.js';
import {
  decays,
  isUnstable,
  NUTRILLIUM_BEHAVIORS,
  NutrilliumIdSchema,
  UNSTABLE_IDS,
} from './behaviors.js';
import { VentOrderSchema } from './schema.js';
import { capacityAt, containedOf, nutrilliumOf, stockAt } from './stock.js';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export const NutrilliumStockViewSchema = z.strictObject({
  id: NutrilliumIdSchema,
  number: z.number().int().min(1).max(9),
  name: z.string(),
  /** kg now. */
  amount: z.number().min(0),
  /** Held in containment (NT-1 to NT-6). */
  unstable: z.boolean(),
  contained: z.number().min(0),
  uncontained: z.number().min(0),
  /** How long half of the uncontained stock takes to decay; null if it never decays. */
  halfLife: GameDurationSchema.nullable(),
});

export const NutrilliumPartSchema = z.strictObject({
  behaviors: z.array(NutrilliumStockViewSchema),
  /** Containment in kg. */
  capacity: z.number().min(0),
  /** kg of it in use. */
  used: z.number().min(0),
  /** kg of unstable stock beyond containment: decaying, and risking incidents. */
  overCapacity: z.number().min(0),
  ventOrder: VentOrderSchema,
});
export type NutrilliumPart = z.infer<typeof NutrilliumPartSchema>;

export function nutrilliumPart(state: GalaxyState, commanderId: string): NutrilliumPart {
  const n = nutrilliumOf(state, commanderId);
  const at = Math.max(state.advancedTo, n.asOf);
  const stock = stockAt(n, at);
  const capacity = capacityAt(n, at);
  const contained = containedOf(stock, capacity);
  const halfLives = tuning.nutrillium.halfLives.value;
  const used = UNSTABLE_IDS.reduce((sum, id) => sum + contained[id], 0);
  const over = UNSTABLE_IDS.reduce((sum, id) => sum + stock[id] - contained[id], 0);
  return {
    behaviors: NUTRILLIUM_BEHAVIORS.map((b) => {
      const held = isUnstable(b.id) ? contained[b.id] : 0;
      return {
        id: b.id,
        number: b.number,
        name: b.name,
        amount: round3(stock[b.id]),
        unstable: isUnstable(b.id),
        contained: round3(held),
        uncontained: round3(isUnstable(b.id) ? stock[b.id] - held : 0),
        halfLife: decays(b.id) ? halfLives[b.id] : null,
      };
    }),
    capacity: round3(capacity),
    used: round3(used),
    overCapacity: round3(over),
    ventOrder: n.ventOrder,
  };
}

export const nutrilliumViewPart = viewPart(NutrilliumPartSchema, nutrilliumPart);
