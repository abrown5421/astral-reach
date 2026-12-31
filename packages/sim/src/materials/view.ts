// The stockpiles view part (AR-0154): what the vessel's cargo hold carries, by material, with its
// capacity and what's free.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { viewPart } from '../views/index.js';
import { MATERIAL_CATEGORIES, MATERIAL_TIERS, MATERIALS } from './catalog.js';
import { cargoCapacity, cargoFree, cargoOf, cargoUsed } from './stockpile.js';

export const StockpileItemViewSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  category: z.enum(MATERIAL_CATEGORIES),
  tier: z.enum(MATERIAL_TIERS),
  kg: z.number().positive(),
});
export type StockpileItemView = z.infer<typeof StockpileItemViewSchema>;

export const StockpilesPartSchema = z.strictObject({
  vessel: z.strictObject({
    /** kg the cargo hold can carry. */
    capacity: z.number().positive(),
    used: z.number().min(0),
    free: z.number().min(0),
    /** In the master list's order. */
    items: z.array(StockpileItemViewSchema),
  }),
});
export type StockpilesPart = z.infer<typeof StockpilesPartSchema>;

export function stockpilesPart(state: GalaxyState, commanderId: string): StockpilesPart {
  const cargo = cargoOf(state, commanderId);
  return {
    vessel: {
      capacity: cargoCapacity(state, commanderId),
      used: cargoUsed(state, commanderId),
      free: cargoFree(state, commanderId),
      items: MATERIALS.filter((m) => Object.hasOwn(cargo, m.id)).map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        tier: m.tier,
        kg: cargo[m.id] as number,
      })),
    },
  };
}

export const stockpilesViewPart = viewPart(StockpilesPartSchema, stockpilesPart);
