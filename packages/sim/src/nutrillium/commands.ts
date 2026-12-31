// Nutrillium commands (AR-0146; 0060 40d): venting is free and instant, and the vent order is a
// standing order for byproducts as they arrive.

import { z } from 'zod';
import { defineCommand, reject } from '../commands/index.js';
import { behaviorLabel, UnstableIdSchema } from './behaviors.js';
import { VentOrderSchema } from './schema.js';
import { changeNutrillium } from './store.js';
import { availableNutrillium } from './stock.js';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** `vent-nutrillium`: discards some or all of an unstable behavior's stock. */
export const ventNutrillium = defineCommand(
  'vent-nutrillium',
  {
    behavior: UnstableIdSchema,
    /** How much, in kg; all of it when left out. */
    amount: z.number().positive().optional(),
  },
  (state, { behavior, amount }, { commanderId, now }) => {
    const held = availableNutrillium(state, commanderId, behavior, now);
    if (held <= 0) return reject('CONFLICT', `There is no ${behaviorLabel(behavior)} to vent.`);
    if (amount !== undefined && amount > held + 1e-9) {
      return reject(
        'VALIDATION',
        `Only ${String(round3(held))} kg of ${behaviorLabel(behavior)} is held.`,
      );
    }
    const vented = Math.min(amount ?? held, held);
    const next = changeNutrillium(state, commanderId, now, (n) => ({
      ...n,
      stock: { ...n.stock, [behavior]: Math.max(0, (n.stock[behavior] ?? 0) - vented) },
    }));
    return {
      state: next,
      events: [{ kind: 'nutrillium-vented', data: { behavior, amount: round3(vented) } }],
    };
  },
);

/** `set-vent-order`: what happens to unstable byproducts as they arrive. */
export const setVentOrder = defineCommand(
  'set-vent-order',
  { order: VentOrderSchema },
  (state, { order }, { commanderId, now }) => ({
    state: changeNutrillium(state, commanderId, now, (n) => ({ ...n, ventOrder: order })),
    events: [{ kind: 'vent-order-set', data: { order } }],
  }),
);

export const NUTRILLIUM_COMMANDS = [ventNutrillium, setVentOrder] as const;
