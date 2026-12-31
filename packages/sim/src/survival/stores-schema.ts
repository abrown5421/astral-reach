// A Commander's ship stores, as stored (AR-0163; 0047): food, the water, oxygen and nitrogen tanks,
// Medpacs and A.R.I. Credits. Ship stores aren't cargo: they sit in the vessel's own stores, not
// the cargo hold (food alone is hundreds of tonnes). Food is settled at `asOf`; what the crew has
// eaten since is worked out in closed form when read (AR-0164).
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

export const CommanderStoresSchema = z.strictObject({
  /** kg of food at `asOf`. */
  food: z.number().min(0),
  /** kg in each tank. */
  water: z.number().min(0),
  oxygen: z.number().min(0),
  nitrogen: z.number().min(0),
  medpacs: z.number().int().min(0),
  /** A.R.I. Credits, to two decimals. */
  credits: z.number().min(0),
  /** When food was last settled (epoch ms). */
  asOf: z.number().int(),
});
export type CommanderStores = z.infer<typeof CommanderStoresSchema>;
