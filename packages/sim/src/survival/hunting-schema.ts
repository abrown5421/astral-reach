// What a Commander knows of the species they hunt, as stored (AR-0166; 0046 83): the species
// Science has surveyed (their nutrition and toxicity are known) and those whose meat poisoned the
// crew (known to be toxic the hard way).
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

export const CommanderHuntingSchema = z.strictObject({
  /** Species Science has surveyed, as `systemId/speciesId`, sorted. */
  surveyed: z.array(z.string()),
  /** Species whose meat poisoned those who ate it, as `systemId/speciesId`, sorted. */
  poisonedBy: z.array(z.string()),
});
export type CommanderHunting = z.infer<typeof CommanderHuntingSchema>;
