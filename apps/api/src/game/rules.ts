// The game rules the API runs (AR-0020): which commands, timer kinds, view parts and event
// visibility rules are registered. Real game systems add theirs here as later epics land.
//
// The dev system (packages/sim dev/) is registered only in local and test builds, like every dev
// tool (0051): staging and production never accept a dev command.

import {
  BASE_VIEW_PARTS,
  DEV_COMMAND_DEFINITIONS,
  DEV_TIMER_KINDS,
  DEV_VIEW_PARTS,
  defineCommandRegistry,
  defineEventVisibility,
  defineTimerKinds,
  defineViewParts,
  type CommandRegistry,
  type EventVisibility,
  type TimerKinds,
  type ViewRegistry,
} from '@astral-reach/sim';
import type { AppEnv } from '../settings.js';

export interface GameRules {
  readonly commands: CommandRegistry;
  readonly timerKinds: TimerKinds;
  readonly views: ViewRegistry;
  readonly eventVisibility: EventVisibility;
}

/** Whether dev tools (dev commands, the dev Commander header) are available. */
export function devToolsEnabled(appEnv: AppEnv): boolean {
  return appEnv === 'local' || appEnv === 'test';
}

export function gameRulesFor(appEnv: AppEnv): GameRules {
  const dev = devToolsEnabled(appEnv);
  return Object.freeze({
    commands: defineCommandRegistry(dev ? DEV_COMMAND_DEFINITIONS : []),
    timerKinds: defineTimerKinds(dev ? { ...DEV_TIMER_KINDS } : {}),
    views: defineViewParts(dev ? { ...BASE_VIEW_PARTS, ...DEV_VIEW_PARTS } : BASE_VIEW_PARTS),
    eventVisibility: defineEventVisibility({}),
  });
}
