// What the galaxy stores about each Commander's milestones (AR-0112): the milestones awarded, in
// order, each with the real time it was awarded (its game date follows from the galaxy's calendar).
// Nothing ever removes one (0066 49c). From galaxy version 11 (AR-0115), also how many of their
// milestone events the Commander has closed: the rest wait in the queue, in order.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/duration.js';
import { MilestoneNumberSchema } from './schema.js';

export const AwardedMilestoneSchema = z.strictObject({
  number: MilestoneNumberSchema,
  /** When it was awarded: when its criteria became true. */
  at: RealTimestampSchema,
});
export type AwardedMilestone = z.infer<typeof AwardedMilestoneSchema>;

const inOrder = (m: { readonly awarded: readonly AwardedMilestone[] }) =>
  m.awarded.every((a, i) => a.number === i + 1);
const IN_ORDER = { message: 'Milestones are awarded in order, with no gaps.' };

/** Galaxy version 10: awards only. */
export const CommanderMilestonesV1Schema = z
  .strictObject({
    /** Awarded milestones, 1, 2, 3, … with no gaps. */
    awarded: z.array(AwardedMilestoneSchema),
  })
  .refine(inOrder, IN_ORDER);

export const CommanderMilestonesSchema = z
  .strictObject({
    /** Awarded milestones, 1, 2, 3, … with no gaps. */
    awarded: z.array(AwardedMilestoneSchema),
    /** How many milestone events, from the first, the Commander has closed (AR-0115). */
    closed: z.number().int().min(0),
  })
  .refine(inOrder, IN_ORDER)
  .refine((m) => m.closed <= m.awarded.length, {
    message: 'Only awarded milestone events can be closed.',
  });
export type CommanderMilestones = z.infer<typeof CommanderMilestonesSchema>;
