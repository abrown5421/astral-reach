// The jump drive view part (AR-0149): the stage and range, the parts still damaged, and what the
// next stage needs.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { GameDurationSchema } from '../time/index.js';
import { viewPart } from '../views/index.js';
import {
  JUMP_DRIVE_PART_NAMES,
  JumpDrivePartSchema,
  JumpDriveStageSchema,
  jumpDriveOf,
  stageMilestone,
  stageRange,
  upgradeNeeds,
  upgradeProblem,
} from './drive.js';

export const JumpDriveViewSchema = z.strictObject({
  stage: JumpDriveStageSchema,
  /** Light-years. */
  range: z.number().positive(),
  /** No damaged parts: it can jump. */
  repaired: z.boolean(),
  damaged: z.array(z.strictObject({ id: JumpDrivePartSchema, name: z.string() })),
  /** The next stage and what it needs; null at stage 4. */
  next: z
    .strictObject({
      stage: JumpDriveStageSchema,
      range: z.number().positive(),
      milestone: z.strictObject({ number: z.number().int(), name: z.string() }),
      engineeringLevel: z.number().int(),
      /** kg of each material (the materials catalog takes them, E15). */
      materials: z.array(z.strictObject({ id: z.string(), amount: z.number().positive() })),
      baseDuration: GameDurationSchema,
      /** Why it can't start now, or null. */
      problem: z.string().nullable(),
    })
    .nullable(),
});
export type JumpDriveView = z.infer<typeof JumpDriveViewSchema>;

export function jumpDriveView(state: GalaxyState, commanderId: string): JumpDriveView {
  const drive = jumpDriveOf(state, commanderId);
  const nextStage = drive.stage + 1;
  const needs = nextStage <= 4 ? upgradeNeeds(nextStage) : undefined;
  return {
    stage: drive.stage,
    range: stageRange(drive.stage),
    repaired: drive.damaged.length === 0,
    damaged: drive.damaged.map((id) => ({ id, name: JUMP_DRIVE_PART_NAMES[id] })),
    next:
      needs === undefined
        ? null
        : {
            stage: nextStage,
            range: stageRange(nextStage),
            milestone: stageMilestone(nextStage),
            engineeringLevel: needs.engineeringLevel,
            materials: Object.entries(needs.materials).map(([id, amount]) => ({ id, amount })),
            baseDuration: needs.time,
            problem: upgradeProblem(state, commanderId) ?? null,
          },
  };
}

/** The `jumpDrive` view part. */
export const jumpDriveViewPart = viewPart(JumpDriveViewSchema, jumpDriveView);
