// What the galaxy stores about each Commander's milestones (AR-0112): the milestones awarded, in
// order, each with the real time it was awarded (its game date follows from the galaxy's calendar).
// Nothing ever removes one (0066 49c).

import { z } from 'zod';
import { RealTimestampSchema } from '../time/duration.js';
import { MilestoneNumberSchema } from './schema.js';

export const AwardedMilestoneSchema = z.strictObject({
  number: MilestoneNumberSchema,
  /** When it was awarded: when its criteria became true. */
  at: RealTimestampSchema,
});
export type AwardedMilestone = z.infer<typeof AwardedMilestoneSchema>;

export const CommanderMilestonesSchema = z
  .strictObject({
    /** Awarded milestones, 1, 2, 3, … with no gaps. */
    awarded: z.array(AwardedMilestoneSchema),
  })
  .refine((m) => m.awarded.every((a, i) => a.number === i + 1), {
    message: 'Milestones are awarded in order, with no gaps.',
  });
export type CommanderMilestones = z.infer<typeof CommanderMilestonesSchema>;
