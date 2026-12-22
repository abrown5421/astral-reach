// The catch-up harness (AR-0011, CLAUDE.md testing rules). Test-only: excluded from the build.
//
// A catch-up script is a starting galaxy state, the command and timer kinds in play, a list of
// commands at given real times, and a target time. `runCatchUp` plays it the way the API does
// (advanceTo(t), then the commands at t) and adds extra advanceTo calls according to a stepping:
//
//   { kind: 'single' }                      only the command times and the target
//   { kind: 'every', ms }                   also every `ms` (e.g. every minute or hour)
//   { kind: 'random', seed, minMs, maxMs }  also at seeded random intervals
//
// Lazy timers must not care how time is sliced: every stepping has to give the same final state
// and the same events. `compareCatchUp` checks that. If it ever fails, some rule reads state
// between steps that it shouldn't: fix the rule, not the test.
//
// Later epics reuse this with their own command and timer kinds (see catch-up.test.ts).

import {
  applyCommand,
  type CommandRegistry,
  type GameEvent,
  type Rejection,
} from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { createRng } from '../rng/index.js';
import { rootSeed } from '../seed/index.js';
import { advanceTo, type TimerKinds } from '../timers/index.js';

/** A command issued at a real time by a Commander. */
export interface ScriptedCommand {
  readonly at: number;
  readonly commanderId: string;
  readonly command: unknown;
}

export interface CatchUpScript {
  readonly name: string;
  readonly start: GalaxyState;
  readonly commands: CommandRegistry;
  readonly timerKinds: TimerKinds;
  /** Commands in time order; all at or before `target`. */
  readonly script: readonly ScriptedCommand[];
  readonly target: number;
}

export type Stepping =
  | { readonly kind: 'single' }
  | { readonly kind: 'every'; readonly ms: number }
  | {
      readonly kind: 'random';
      readonly seed: string;
      readonly minMs: number;
      readonly maxMs: number;
    };

export interface CatchUpRun {
  readonly state: GalaxyState;
  readonly events: readonly GameEvent[];
  readonly rejections: readonly { readonly at: number; readonly rejection: Rejection }[];
  /** How many advanceTo calls were made. */
  readonly advances: number;
}

function stepTimes(start: number, target: number, stepping: Stepping): number[] {
  const times: number[] = [];
  if (stepping.kind === 'every') {
    if (!(stepping.ms >= 1)) throw new Error('A step must be at least 1 ms.');
    for (let t = start + stepping.ms; t < target; t += stepping.ms) times.push(t);
  } else if (stepping.kind === 'random') {
    const rng = createRng(rootSeed(stepping.seed));
    for (
      let t = start + rng.nextInt(stepping.minMs, stepping.maxMs);
      t < target;
      t += rng.nextInt(stepping.minMs, stepping.maxMs)
    ) {
      times.push(t);
    }
  }
  return times;
}

/** Plays a script to its target with the given stepping. Throws if the engine reports an error. */
export function runCatchUp(script: CatchUpScript, stepping: Stepping): CatchUpRun {
  const start = script.start.advancedTo;
  let previous = start;
  for (const scripted of script.script) {
    if (scripted.at < previous || scripted.at > script.target) {
      throw new Error(
        `${script.name}: commands must be in time order and at or before the target.`,
      );
    }
    previous = scripted.at;
  }

  const checkpoints = [
    ...new Set([
      ...stepTimes(start, script.target, stepping),
      ...script.script.map((c) => c.at),
      script.target,
    ]),
  ].sort((a, b) => a - b);
  let state = script.start;
  const events: GameEvent[] = [];
  const rejections: { at: number; rejection: Rejection }[] = [];
  let advances = 0;
  let next = 0;

  for (const t of checkpoints) {
    const advanced = advanceTo(state, t, script.timerKinds);
    advances++;
    if (!advanced.ok)
      throw new Error(`${script.name}: advanceTo(${t}) failed: ${advanced.error.message}`);
    state = advanced.state;
    events.push(...advanced.events);
    for (
      ;
      next < script.script.length && (script.script[next] as ScriptedCommand).at === t;
      next++
    ) {
      const { commanderId, command } = script.script[next] as ScriptedCommand;
      const applied = applyCommand(script.commands, state, command, { now: t, commanderId });
      if (applied.ok) {
        state = applied.state;
        events.push(...applied.events);
      } else {
        rejections.push({ at: t, rejection: applied.rejection });
      }
    }
  }
  return { state, events, rejections, advances };
}

/** The first difference between two runs, or null if they match. */
export function catchUpDifference(a: CatchUpRun, b: CatchUpRun): string | null {
  if (JSON.stringify(a.state) !== JSON.stringify(b.state)) return 'final states differ';
  if (a.events.length !== b.events.length)
    return `event counts differ (${a.events.length} vs ${b.events.length})`;
  for (let i = 0; i < a.events.length; i++) {
    if (JSON.stringify(a.events[i]) !== JSON.stringify(b.events[i])) return `event ${i} differs`;
  }
  if (JSON.stringify(a.rejections) !== JSON.stringify(b.rejections)) return 'rejections differ';
  return null;
}

/** Runs a script with each stepping and reports any stepping whose result differs from the first. */
export function compareCatchUp(
  script: CatchUpScript,
  steppings: readonly Stepping[],
): { readonly runs: readonly CatchUpRun[]; readonly differences: readonly string[] } {
  const runs = steppings.map((stepping) => runCatchUp(script, stepping));
  const [reference] = runs;
  const differences: string[] = [];
  runs.forEach((run, i) => {
    const difference = reference && i > 0 ? catchUpDifference(reference, run) : null;
    if (difference)
      differences.push(`${script.name}, stepping ${JSON.stringify(steppings[i])}: ${difference}`);
  });
  return { runs, differences };
}
