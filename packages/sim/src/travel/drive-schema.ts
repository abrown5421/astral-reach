// The jump drive's stored shape (AR-0149; 0056, 0088): its stage and the parts still damaged.
// Kept apart from the rules so the galaxy state can import it.

import { z } from 'zod';

/** The seven parts that can arrive damaged (0056 38a, 0088 87a). */
export const JUMP_DRIVE_PARTS = [
  'containment-chamber',
  'navigation-calibration',
  'structural-frame',
  'power-coupling',
  'coolant-loop',
  'radiation-shielding',
  'drive-control-core',
] as const;
export const JumpDrivePartSchema = z.enum(JUMP_DRIVE_PARTS);
export type JumpDrivePart = z.infer<typeof JumpDrivePartSchema>;

export const JUMP_DRIVE_PART_NAMES: Readonly<Record<JumpDrivePart, string>> = Object.freeze({
  'containment-chamber': 'Containment Chamber',
  'navigation-calibration': 'Navigation Calibration',
  'structural-frame': 'Structural Frame',
  'power-coupling': 'Power Coupling',
  'coolant-loop': 'Coolant Loop',
  'radiation-shielding': 'Radiation Shielding',
  'drive-control-core': 'Drive Control Core',
});

/** Damaged at every start (0056 38b). */
export const ALWAYS_DAMAGED: readonly JumpDrivePart[] = [
  'containment-chamber',
  'navigation-calibration',
];

export const JumpDriveStageSchema = z.number().int().min(1).max(4);

export const JumpDriveSchema = z.strictObject({
  stage: JumpDriveStageSchema,
  /** The parts still damaged; the drive can't jump until this is empty. */
  damaged: z.array(JumpDrivePartSchema),
});
export type JumpDrive = z.infer<typeof JumpDriveSchema>;
