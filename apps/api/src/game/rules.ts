// The game rules the API runs (AR-0020): which commands, timer kinds, view parts and event
// visibility rules are registered. Real game systems add theirs here as later epics land.
//
// The dev system (packages/sim dev/) is registered only in local and test builds, like every dev
// tool (0051): staging and production never accept a dev command.

import {
  BASE_VIEW_PARTS,
  DEV_ACTIONS,
  DEV_COMMAND_DEFINITIONS,
  DEV_TIMER_KINDS,
  DEV_VIEW_PARTS,
  defineCommandRegistry,
  defineEventVisibility,
  defineTimerKinds,
  defineViewParts,
  type ActionRegistry,
  type CommandRegistry,
  type EventVisibility,
  type TimerKinds,
  type ViewRegistry,
} from '@astral-reach/sim';

export interface GameRules {
  readonly commands: CommandRegistry;
  readonly timerKinds: TimerKinds;
  readonly views: ViewRegistry;
  readonly eventVisibility: EventVisibility;
  /** Dev actions (AR-0041): only with dev tools on; never part of `commands`. */
  readonly devActions: ActionRegistry | undefined;
}

/** The rules the API plays by. With dev tools on (`settings.devTools`), the dev commands too. */
export function gameRulesFor(dev: boolean): GameRules {
  return Object.freeze({
    commands: defineCommandRegistry(dev ? DEV_COMMAND_DEFINITIONS : []),
    timerKinds: defineTimerKinds(dev ? { ...DEV_TIMER_KINDS } : {}),
    views: defineViewParts(dev ? { ...BASE_VIEW_PARTS, ...DEV_VIEW_PARTS } : BASE_VIEW_PARTS),
    eventVisibility: defineEventVisibility({}),
    devActions: dev ? DEV_ACTIONS : undefined,
  });
}
