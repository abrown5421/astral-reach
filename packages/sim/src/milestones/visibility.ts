// Milestone visibility (AR-0114; 0066 49g, 0059). A Commander's milestone is visible to anyone who
// has detected them, and "much weaker" in combat means a gap of 3 or more milestones (Q90).
//
// Detection arrives with E24: until then the provider detects no one, so no other Commander's
// milestone appears in any view. Award events stay with their own Commander (eventsFor).

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart, type ViewPart } from '../views/index.js';
import { currentMilestone } from './engine.js';
import { milestone } from './ladder.js';
import { MilestoneNumberSchema, type MilestoneNumber } from './schema.js';

/** The Commanders a viewer has detected (E24 fills this in). */
export type DetectionProvider = (state: GalaxyState, viewerId: string) => readonly string[];

/** Before detection exists (E24): no one is detected. */
export const NO_DETECTION: DetectionProvider = () => [];

/** The `knownMilestones` view part: the milestone of each other Commander the viewer detected. */
export const KnownMilestonesPartSchema = z.strictObject({
  commanders: z.array(
    z.strictObject({
      commanderId: z.string(),
      number: MilestoneNumberSchema,
      name: z.string(),
    }),
  ),
});
export type KnownMilestonesPart = z.infer<typeof KnownMilestonesPartSchema>;

/** The detected Commanders' milestones, in ID order: never the viewer, never anyone undetected. */
export function knownMilestones(
  state: GalaxyState,
  viewerId: string,
  detection: DetectionProvider,
): KnownMilestonesPart {
  const detected = new Set(detection(state, viewerId));
  const commanders = Object.keys(state.commanders)
    .filter((id) => id !== viewerId && detected.has(id))
    .sort()
    .flatMap((commanderId) => {
      const number = currentMilestone(state, commanderId);
      if (number === 0) return [];
      return [{ commanderId, number, name: milestone(number as MilestoneNumber).name }];
    });
  return { commanders };
}

/** The `knownMilestones` view part for a detection provider. */
export function knownMilestonesPart(
  detection: DetectionProvider,
): ViewPart<typeof KnownMilestonesPartSchema> {
  return viewPart(KnownMilestonesPartSchema, (state, viewerId) =>
    knownMilestones(state, viewerId, detection),
  );
}

/** Whether the defender is "much weaker" than the attacker: the milestone gap in tuning or more. */
export function isMuchWeaker(state: GalaxyState, attackerId: string, defenderId: string): boolean {
  const gap = currentMilestone(state, attackerId) - currentMilestone(state, defenderId);
  return gap >= tuning.milestones.muchWeakerGap.value;
}
