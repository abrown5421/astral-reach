// Interface stages and unlocks (AR-0057; 0045 81f, 0066). The HUD grows through four interface
// stages, each adding panels and map levels; nothing is removed. The view's `interface` part says
// which stage a Commander has reached and which unlock keys they hold. Milestones (E11) will grant
// them; until then every Commander is at the Vessel stage with no unlocks.

import { z } from 'zod';

/** The four interface stages, in order (glossary: Interface Stage). */
export const INTERFACE_STAGES = ['vessel', 'home-system', 'sector', 'galactic'] as const;
export const InterfaceStageSchema = z.enum(INTERFACE_STAGES);
export type InterfaceStage = z.infer<typeof InterfaceStageSchema>;

/** The later of two stages. */
export function laterStage(a: InterfaceStage, b: InterfaceStage): InterfaceStage {
  return INTERFACE_STAGES.indexOf(a) >= INTERFACE_STAGES.indexOf(b) ? a : b;
}

/** Whether `stage` has reached `required`. */
export function stageReached(stage: InterfaceStage, required: InterfaceStage): boolean {
  return INTERFACE_STAGES.indexOf(stage) >= INTERFACE_STAGES.indexOf(required);
}

/** What a panel (or other interface feature) needs before it shows, in kebab case. */
export const UnlockKeySchema = z
  .string()
  .max(60)
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'An unlock key is kebab case.');
export type UnlockKey = z.infer<typeof UnlockKeySchema>;

/** The `interface` view part: the Commander's interface stage and unlock keys. */
export const InterfacePartSchema = z.strictObject({
  stage: InterfaceStageSchema,
  unlocks: z.array(UnlockKeySchema),
});
export type InterfacePart = z.infer<typeof InterfacePartSchema>;

/** Where every Commander starts. */
export const STARTING_INTERFACE: InterfacePart = { stage: 'vessel', unlocks: [] };
