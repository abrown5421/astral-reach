// The unlock registry (AR-0113; 0066 49d, 0098 M3). Every unlock a milestone grants has an ID here,
// with the milestone that grants it. Other systems ask this registry what a Commander has unlocked
// and what their caps are; they never compare milestone numbers themselves.
//
// - The ladder's unlocks (0066 49k, 0098 M3): panels, departments, tools, caps and the three
//   Translocator Schematic pieces.
// - Survey capability tiers (0054, 0100): `survey-capability-N`, at the milestones the tuning gives
//   (Q105, provisional).
//
// Milestones are never lost (49g), so an unlock, once held, is held for good.

import { z } from 'zod';
import {
  INTERFACE_STAGES,
  STARTING_INTERFACE,
  UnlockKeySchema,
  type InterfacePart,
  type InterfaceStage,
} from '../contract/interface.js';
import type { DepartmentLevelHooks } from '../departments/levels.js';
import type { GalaxyState } from '../galaxy/index.js';
import { RealTimestampSchema } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { currentMilestone, milestonesOf } from './engine.js';
import { MILESTONES, milestoneStage } from './ladder.js';
import { MILESTONE_COUNT, MilestoneNumberSchema, type MilestoneNumber } from './schema.js';
import type { AwardedMilestone } from './state.js';

export interface Unlock {
  readonly id: string;
  /** The milestone that grants it. */
  readonly milestone: MilestoneNumber;
}

/** The survey capability tier unlock for tier `n` (2 and up; tier 1 is where everyone starts). */
export const surveyCapabilityUnlock = (tier: number): string => `survey-capability-${tier}`;

function build(): readonly Unlock[] {
  const unlocks: Unlock[] = MILESTONES.flatMap((m) =>
    m.unlocks.map((id) => ({ id, milestone: m.number })),
  );
  tuning.milestones.surveyCapability.value.forEach((at, i) => {
    unlocks.push({ id: surveyCapabilityUnlock(i + 2), milestone: at as MilestoneNumber });
  });
  unlocks.sort((a, b) => a.milestone - b.milestone);
  const ids = new Set<string>();
  for (const unlock of unlocks) {
    if (ids.has(unlock.id)) throw new Error(`The unlock ${unlock.id} is granted twice.`);
    ids.add(unlock.id);
  }
  return Object.freeze(unlocks.map((u) => Object.freeze(u)));
}

/** Every unlock, in milestone order. */
export const UNLOCKS: readonly Unlock[] = build();

const BY_ID: ReadonlyMap<string, Unlock> = new Map(UNLOCKS.map((u) => [u.id, u]));

/** The unlock with this ID; throws for an ID the registry doesn't know. */
export function unlock(id: string): Unlock {
  const found = BY_ID.get(id);
  if (found === undefined) throw new Error(`There is no unlock ${id}.`);
  return found;
}

/** Whether the registry knows this unlock ID. */
export function isUnlockId(id: string): boolean {
  return BY_ID.has(id);
}

/** Whether a Commander holds an unlock: they have been awarded the milestone that grants it. */
export function isUnlocked(state: GalaxyState, commanderId: string, unlockId: string): boolean {
  return unlock(unlockId).milestone <= currentMilestone(state, commanderId);
}

/** Every unlock a Commander holds, in milestone order. */
export function unlocksOf(state: GalaxyState, commanderId: string): readonly string[] {
  const reached = currentMilestone(state, commanderId);
  return UNLOCKS.filter((u) => u.milestone <= reached).map((u) => u.id);
}

/** The unlocks a milestone grants, in registry order. */
export function unlocksAt(number: MilestoneNumber): readonly string[] {
  return UNLOCKS.filter((u) => u.milestone === number).map((u) => u.id);
}

/** The highest `n` whose `<prefix>-n` unlock the Commander holds, or `base` if none. */
function tier(
  state: GalaxyState,
  commanderId: string,
  prefix: string,
  base: number,
  top: number,
): number {
  let reached = base;
  for (let n = base + 1; n <= top; n += 1) {
    const id = `${prefix}-${n}`;
    if (isUnlockId(id) && isUnlocked(state, commanderId, id)) reached = n;
  }
  return reached;
}

/** The highest level the Commander's milestones allow any department (1–5; 0055, 0066 49k). */
export function departmentLevelCap(state: GalaxyState, commanderId: string): number {
  return tier(state, commanderId, 'department-level', 1, 5);
}

/** The department level hooks the game plays by: the milestone cap; structures free until E15, E21. */
export const MILESTONE_LEVEL_HOOKS: DepartmentLevelHooks = Object.freeze({
  milestoneCap: departmentLevelCap,
  structure: () => [],
});

/** The jump drive stage the Commander's milestones allow (1–4; 0056). */
export function jumpStage(state: GalaxyState, commanderId: string): number {
  return tier(state, commanderId, 'jump-stage', 1, 4);
}

/** The vessel's cargo tier (1–2; 49k "more cargo"). */
export function cargoTier(state: GalaxyState, commanderId: string): number {
  return tier(state, commanderId, 'cargo-tier', 1, 2);
}

/** The storage tier (1–2; 49k "more storage"). */
export function storageTier(state: GalaxyState, commanderId: string): number {
  return tier(state, commanderId, 'storage-tier', 1, 2);
}

/** The survey capability tier from milestones (1 and up; 0054, 0100). Science's level adds to it (E13). */
export function surveyCapabilityTier(state: GalaxyState, commanderId: string): number {
  return tier(
    state,
    commanderId,
    'survey-capability',
    1,
    tuning.milestones.surveyCapability.value.length + 1,
  );
}

/** How far a Commander's comms reach, from nearest to farthest (0066 49k). */
export const COMMS_RANGES = ['system', 'nearby-systems', 'sector', 'galaxy'] as const;
export type CommsRange = (typeof COMMS_RANGES)[number];

/** How far the Commander's comms reach. */
export function commsRange(state: GalaxyState, commanderId: string): CommsRange {
  if (isUnlocked(state, commanderId, 'comms-galaxy')) return 'galaxy';
  if (isUnlocked(state, commanderId, 'comms-sector')) return 'sector';
  if (isUnlocked(state, commanderId, 'comms-nearby-systems')) return 'nearby-systems';
  return 'system';
}

/** The Commander's interface stage: their current milestone's (Vessel before any). */
export function interfaceStage(state: GalaxyState, commanderId: string): InterfaceStage {
  const reached = currentMilestone(state, commanderId);
  return reached === 0 ? INTERFACE_STAGES[0] : milestoneStage(reached as MilestoneNumber);
}

/** The Commander's interface from their milestones: stage and unlock keys (the `interface` part). */
export function milestoneInterface(state: GalaxyState, commanderId: string): InterfacePart {
  if (!Object.hasOwn(state.commanders, commanderId)) return STARTING_INTERFACE;
  return { stage: interfaceStage(state, commanderId), unlocks: [...unlocksOf(state, commanderId)] };
}

/** The three Translocator Schematic pieces (0098 M3). */
export const TRANSLOCATOR_SCHEMATICS = [
  'translocator-schematic-1',
  'translocator-schematic-2',
  'translocator-schematic-3',
] as const;

/** Whether the Commander holds all three schematic pieces, so can build the Translocator (E22). */
export function canBuildTranslocator(state: GalaxyState, commanderId: string): boolean {
  return TRANSLOCATOR_SCHEMATICS.every((id) => isUnlocked(state, commanderId, id));
}

/** The `unlocks` view part: what the Commander holds, when it came, and their caps. */
export const UnlocksPartSchema = z.strictObject({
  /** The Commander's current milestone (0 before Expedition). */
  milestone: z.number().int().min(0).max(MILESTONE_COUNT),
  /** Every unlock held, in milestone order, with the milestone and when it was awarded. */
  unlocks: z.array(
    z.strictObject({
      id: UnlockKeySchema,
      milestone: MilestoneNumberSchema,
      at: RealTimestampSchema,
    }),
  ),
  caps: z.strictObject({
    departmentLevel: z.number().int().min(1).max(5),
    jumpStage: z.number().int().min(1).max(4),
    cargoTier: z.number().int().min(1),
    storageTier: z.number().int().min(1),
    surveyCapability: z.number().int().min(1),
    commsRange: z.enum(COMMS_RANGES),
  }),
  canBuildTranslocator: z.boolean(),
});
export type UnlocksPart = z.infer<typeof UnlocksPartSchema>;

/** Builds the `unlocks` view part for a Commander. */
export function unlocksPart(state: GalaxyState, commanderId: string): UnlocksPart {
  const awarded = milestonesOf(state, commanderId).awarded;
  return {
    milestone: awarded.length,
    unlocks: UNLOCKS.filter((u) => u.milestone <= awarded.length).map((u) => ({
      id: u.id,
      milestone: u.milestone,
      at: (awarded[u.milestone - 1] as AwardedMilestone).at,
    })),
    caps: {
      departmentLevel: departmentLevelCap(state, commanderId),
      jumpStage: jumpStage(state, commanderId),
      cargoTier: cargoTier(state, commanderId),
      storageTier: storageTier(state, commanderId),
      surveyCapability: surveyCapabilityTier(state, commanderId),
      commsRange: commsRange(state, commanderId),
    },
    canBuildTranslocator: canBuildTranslocator(state, commanderId),
  };
}
