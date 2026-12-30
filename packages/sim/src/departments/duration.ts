// Task duration (AR-0102; the factors arrive with AR-0104): base time × crew × head × level × crew
// morale, worked out once when a task starts.

import type { GalaxyState } from '../galaxy/index.js';
import type { GameDuration } from '../time/index.js';
import type { DepartmentId } from './schema.js';
import type { DurationBreakdown } from './tasks-schema.js';

/** A task's duration and how it was worked out, for a task led by `lead` at the state's time. */
export function taskDuration(
  _state: GalaxyState,
  _commanderId: string,
  _lead: DepartmentId,
  base: GameDuration,
): DurationBreakdown {
  return { base, crew: 1, head: 1, level: 1, morale: 1, duration: base };
}
