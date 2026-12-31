// Task duration (AR-0104; 0055 46f, 0062 92a): base time × crew × head × level × crew morale, each
// factor bounded (Q118) so no task becomes near-instant or endless, and every factor shown to the
// player. It's worked out once, when a task starts, and kept with the task: later changes in crew,
// head or level don't alter a running task, so its outcome follows from its inputs and end time
// (0002).
//
// - Crew: (reference ÷ crew) ^ exponent, within its bounds. More crew is faster. With no crew, the
//   head (or a stand-in) still runs one slot at the slowest bound (0062 92a).
// - Head: the head's traits (AR-0106); 1 for a Deputy.
// - Level: the department level's factor.
// - Morale: crew morale, which is favor with the Crew faction (AR-0121): neutral at 50 (Neutral, the
//   rest point), down to the fast bound at 100 and up to the slow bound at 0, in straight lines.
//   Rationing's hunger multiplies it (AR-0164).

// The change module alone: the favor index reaches back here through the starting state.
import { favorWith } from '../favor/change.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { headEffects } from './traits.js';
import { departmentsOf } from './access.js';
import type { Department, DepartmentId } from './schema.js';
import type { DurationBreakdown } from './tasks-schema.js';

/** `value` kept within `[low, high]`. */
export function clampFactor(value: number, [low, high]: readonly [number, number]): number {
  return Math.min(high, Math.max(low, value));
}

/** The crew factor for a department with `crew` assigned. */
export function crewFactor(crew: number): number {
  const bounds = tuning.departments.crewFactorBounds.value;
  if (crew <= 0) return bounds[1];
  const reference = tuning.departments.crewReference.value;
  return clampFactor((reference / crew) ** tuning.departments.crewExponent.value, bounds);
}

/** The head factor: the head's traits (AR-0106), 1 for a Deputy. */
export function headFactor(department: Department): number {
  // A Deputy (no head) has no benefit or drawback: 1 (0097 D3).
  const { speed } = headEffects(department.head?.trait ?? null);
  return clampFactor(speed, tuning.departments.headFactorBounds.value);
}

/** The level factor for a department level (1–5). */
export function levelFactor(level: number): number {
  return tuning.departments.levelFactors.value[level - 1] as number;
}

/** The morale factor for crew morale `favor` (favor with the Crew); 1 without a Crew. */
export function moraleFactor(favor: number | null): number {
  const [fast, slow] = tuning.departments.moraleFactorBounds.value;
  if (favor === null) return clampFactor(1, [fast, slow]);
  const factor =
    favor >= 50 ? 1 - ((favor - 50) / 50) * (1 - fast) : 1 + ((50 - favor) / 50) * (slow - 1);
  return clampFactor(factor, [fast, slow]);
}

/** A task's duration and every factor of it, for a task led by `lead` starting at `now`. */
export function taskDuration(
  state: GalaxyState,
  commanderId: string,
  lead: DepartmentId,
  base: GameDuration,
  now: number,
): DurationBreakdown {
  const department = departmentsOf(state, commanderId)?.[lead];
  if (department === undefined) throw new Error(`${commanderId} has no ${lead} department.`);
  const crew = crewFactor(department.crew);
  const head = headFactor(department);
  const level = levelFactor(department.level);
  // Short rations slow everyone down: rationing's cost in output (AR-0164).
  const hungry = state.stores[commanderId]?.rationing === true;
  // Sickness slows them too: the worst outbreak's output loss (AR-0168; 0042 80b).
  const loss = tuning.survival.outbreaks.value.outputLoss;
  const levels = [loss.mild, loss.serious, loss.severe, loss.critical];
  const sick = (state.outbreaks[commanderId]?.list ?? []).reduce(
    (worst, o) => Math.max(worst, levels[Math.min(3, Math.ceil(o.step / 2) - 1)] ?? 0),
    0,
  );
  const morale =
    (moraleFactor(favorWith(state, commanderId, 'crew', now)) *
      (hungry ? tuning.survival.rationing.value.slowdown : 1)) /
    (1 - sick);
  return {
    base,
    crew,
    head,
    level,
    morale,
    duration: (base * crew * head * level * morale) as GameDuration,
  };
}
