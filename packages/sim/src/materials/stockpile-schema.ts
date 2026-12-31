// Stockpiles' stored shape (AR-0154): kilograms of each material at each place. Kept apart from the
// rules so the galaxy state can import it.

import { z } from 'zod';

const KebabSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);

/** kg of each material held at one place; a material with no entry has none. */
export const StockpileSchema = z.record(KebabSchema, z.number().positive());
export type Stockpile = z.infer<typeof StockpileSchema>;

/** A Commander's stockpiles: the vessel's cargo hold for now; holdings add theirs (E21). */
export const CommanderStockpilesSchema = z.strictObject({
  vessel: StockpileSchema,
});
export type CommanderStockpiles = z.infer<typeof CommanderStockpilesSchema>;
