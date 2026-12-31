// A Commander's passengers, as stored (AR-0165; 0047 77a, 0049): how many sleep in cryostasis, how
// many have been woken, and the standing order that wakes more each game month when food allows.
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

export const CommanderPassengersSchema = z.strictObject({
  /** Passengers asleep in cryostasis, kept there with NT-7. */
  cryo: z.number().int().min(0),
  /** Passengers woken: they eat like the crew. */
  awake: z.number().int().min(0),
  /** The standing wake order: how many to wake each game month when food covers them (0 = off). */
  wakeOrder: z.number().int().min(0),
});
export type CommanderPassengers = z.infer<typeof CommanderPassengersSchema>;
