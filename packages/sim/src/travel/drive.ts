// The jump drive (AR-0149; 0056, 0088, 0066): its damaged parts, its stage and how far it jumps.
//
// The expedition vessel arrives with a broken jump drive. Of the seven parts that can arrive
// damaged, the containment chamber and navigation calibration always are; the seed picks two more
// and how badly each is damaged, and the repairs are the opening arc (AR-0174, E17). Every damaged
// part must be repaired before the first jump (no partial jumps, 0056 38g). Until AR-0174 the drive
// arrives with just the two parts that are always damaged, and only the dev tools repair them.
//
// Repaired, the drive is at stage 1 (15 ly). Engineering upgrades it to 50, 250 and 1,000 ly, each
// stage needing a milestone (5, 10, 15), an Engineering level and materials, rarer at each stage
// and invented ones for stage 4 (Zephyrium, Hadalite). The materials are data until the materials
// catalog (AR-0154, E15) gives tasks a way to take them.

import { z } from 'zod';
import {
  departmentsOf,
  taskKind,
  tasksOf,
  type TaskInput,
  type TaskKind,
} from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { jumpStage, MILESTONES } from '../milestones/index.js';
import type { JumpRangeProvider } from '../survey/index.js';
import { ALWAYS_DAMAGED, type JumpDrive, type JumpDrivePart } from './drive-schema.js';
import { tuning } from '../tuning/index.js';

export {
  ALWAYS_DAMAGED,
  JUMP_DRIVE_PART_NAMES,
  JUMP_DRIVE_PARTS,
  JumpDrivePartSchema,
  JumpDriveSchema,
  JumpDriveStageSchema,
  type JumpDrive,
  type JumpDrivePart,
} from './drive-schema.js';

/** The task kind that upgrades the drive a stage. */
export const UPGRADE_JUMP_DRIVE = 'upgrade-jump-drive';

/** A Commander's jump drive: as stored, or as it arrived (stage 1, the always-damaged parts). */
export function jumpDriveOf(state: GalaxyState, commanderId: string): JumpDrive {
  return Object.hasOwn(state.jumpDrives, commanderId)
    ? (state.jumpDrives[commanderId] as JumpDrive)
    : { stage: 1, damaged: [...ALWAYS_DAMAGED] };
}

/** The state with a Commander's jump drive replaced. */
export function withJumpDrive(
  state: GalaxyState,
  commanderId: string,
  drive: JumpDrive,
): GalaxyState {
  return { ...state, jumpDrives: { ...state.jumpDrives, [commanderId]: drive } };
}

/** The state with one part repaired (the repairs themselves arrive with AR-0174). */
export function repairJumpDrivePart(
  state: GalaxyState,
  commanderId: string,
  part: JumpDrivePart,
): GalaxyState {
  const drive = jumpDriveOf(state, commanderId);
  return withJumpDrive(state, commanderId, {
    ...drive,
    damaged: drive.damaged.filter((p) => p !== part),
  });
}

/** Whether every damaged part is repaired (no partial jumps, 0056 38g). */
export function jumpDriveRepaired(state: GalaxyState, commanderId: string): boolean {
  return jumpDriveOf(state, commanderId).damaged.length === 0;
}

/** How far a stage jumps, in light-years (0056 38f). */
export function stageRange(stage: number): number {
  return tuning.jumpDrive.stageRanges.value[stage - 1] as number;
}

/** How far the drive jumps at its stage, in light-years. */
export function jumpRange(state: GalaxyState, commanderId: string): number {
  return stageRange(jumpDriveOf(state, commanderId).stage);
}

/** The jump range for the local star chart (AR-0142): the drive's stage. */
export const JUMP_DRIVE_RANGE: JumpRangeProvider = Object.freeze({ range: jumpRange });

/** The milestone that unlocks a stage (0066: 5, 10, 15). */
export function stageMilestone(stage: number): { readonly number: number; readonly name: string } {
  const found = MILESTONES.find((m) => m.unlocks.includes(`jump-stage-${String(stage)}`));
  if (found === undefined) throw new Error(`No milestone unlocks jump stage ${String(stage)}.`);
  return { number: found.number, name: found.name };
}

/** What later systems supply to the drive. */
export interface JumpDriveHooks {
  /** What an upgrade to `stage` takes from stores: the materials catalog wires this (E15). */
  readonly materials: (stage: number) => readonly TaskInput[];
}

/** Until materials can be taken (AR-0154, E15), upgrades take none: the needs are data. */
export const NO_JUMP_DRIVE_HOOKS: JumpDriveHooks = Object.freeze({ materials: () => [] });

/** Why the drive can't be upgraded now, or undefined if it can. */
export function upgradeProblem(state: GalaxyState, commanderId: string): string | undefined {
  const drive = jumpDriveOf(state, commanderId);
  if (drive.damaged.length > 0) return 'Repair the jump drive first.';
  if (drive.stage >= 4) return 'The jump drive is at its last stage.';
  if (tasksOf(state, commanderId).running.some((t) => t.kind === UPGRADE_JUMP_DRIVE)) {
    return 'The jump drive is already being upgraded.';
  }
  const next = drive.stage + 1;
  if (jumpStage(state, commanderId) < next) {
    const { number, name } = stageMilestone(next);
    return `Stage ${String(next)} needs milestone ${String(number)} (${name}).`;
  }
  const level = upgradeNeeds(next).engineeringLevel;
  const engineering = departmentsOf(state, commanderId)?.engineering.level ?? 0;
  if (engineering < level) return `Stage ${String(next)} needs Engineering level ${String(level)}.`;
  return undefined;
}

/** What an upgrade to `stage` needs (Q99). */
export function upgradeNeeds(stage: number) {
  const needs = tuning.jumpDrive.upgrades.value[String(stage) as '2' | '3' | '4'];
  if (needs === undefined) throw new Error(`No jump drive stage ${String(stage)}.`);
  return needs;
}

/** The `upgrade-jump-drive` task kind: Engineering takes the drive up a stage. */
export function upgradeJumpDriveKind(hooks: JumpDriveHooks = NO_JUMP_DRIVE_HOOKS): TaskKind {
  return taskKind({
    id: UPGRADE_JUMP_DRIVE,
    name: 'Jump Drive Upgrade',
    lead: 'engineering',
    params: z.strictObject({}),
    baseDuration: (_params, state, commanderId) =>
      upgradeNeeds(Math.min(4, jumpDriveOf(state, commanderId).stage + 1)).time,
    inputs: (state, commanderId) =>
      hooks.materials(Math.min(4, jumpDriveOf(state, commanderId).stage + 1)),
    check: (state, commanderId) => upgradeProblem(state, commanderId),
    complete: (state, commanderId) => {
      const drive = jumpDriveOf(state, commanderId);
      const stage = Math.min(4, drive.stage + 1);
      return {
        state: withJumpDrive(state, commanderId, { ...drive, stage }),
        readouts: { stage, range: stageRange(stage) },
      };
    },
  });
}
