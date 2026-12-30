// The scenario runner (AR-0042): builds a scenario's state anywhere (the API's dev routes, tests,
// the solvability suite). Pure: the base time and the rules are passed in.
//
// It creates the galaxy from the seed at `baseTime`, then runs the steps in order. Before every
// step, and once at the end, time advances to the current moment (`advanceTo`), so timers resolve
// exactly as they would in play. A skip only moves the current moment forward.
//
// Failures come back as data naming the failing step (its number from 1, and what it was), never
// as exceptions.

import { applyAction } from '../actions/index.js';
import { addCommander } from '../commanders/index.js';
import { applyPlayerCommand } from '../commanders/index.js';
import type { GameEvent, Rejection } from '../commands/index.js';
import { devClockSkipMs } from '../contract/dev-clock.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { gameRules, type GameRules } from '../rules/index.js';
import { rootSeed } from '../seed/index.js';
import { migrate } from '../storage/index.js';
import { RealTimestampSchema } from '../time/index.js';
import { advanceTo } from '../timers/index.js';
import { logEvents, viewFor } from '../views/index.js';
import {
  SCENARIO_DOCUMENT,
  scenarioCommanderId,
  type Scenario,
  type ScenarioStep,
} from './schema.js';

export type ScenarioErrorCode =
  /** The file isn't a valid scenario (or can't be migrated to the current format). */
  | 'INVALID_SCENARIO'
  /** The base time isn't integer epoch ms. */
  | 'INVALID_TIME'
  /** The galaxy's generator version isn't registered. */
  | 'UNKNOWN_GENERATOR'
  /** A command or action was rejected (or accepted when a rejection was expected). */
  | 'REJECTED'
  /** An expect step didn't match. */
  | 'EXPECTATION_FAILED'
  /** A step names a Commander that wasn't added, or adds one twice. */
  | 'UNKNOWN_COMMANDER'
  | 'DUPLICATE_COMMANDER'
  /** A dev action step, but the rules have no dev actions. */
  | 'NO_DEV_ACTIONS'
  /** Timers failed to resolve on the way to a step. */
  | 'TIMER_ERROR'
  /** A view couldn't be built. */
  | 'VIEW_ERROR';

export interface ScenarioError {
  readonly code: ScenarioErrorCode;
  /** The failing step's number, from 1; null when the scenario failed before its steps. */
  readonly step: number | null;
  /** A human-readable message, starting with the step it concerns. */
  readonly message: string;
  /** The rejection, when a command or action was rejected. */
  readonly rejection?: Rejection;
}

export interface ScenarioRun {
  /** The scenario as run (migrated to the current format). */
  readonly scenario: Scenario;
  /** The galaxy state after the last step, advanced to `now`. */
  readonly state: GalaxyState;
  /** Every event, in order: timer events, then each command's or action's own. */
  readonly events: readonly GameEvent[];
  /** The time the scenario ends at: the base time plus every skip. */
  readonly now: number;
  /** Real ms skipped in total (`now - baseTime`). */
  readonly skippedMs: number;
  /** The Commander ID of each label, in the order they were added. */
  readonly commanders: Readonly<Record<string, string>>;
}

export type ScenarioResult =
  ({ readonly ok: true } & ScenarioRun) | { readonly ok: false; readonly error: ScenarioError };

/** A short description of a step for messages: `step 3 (command dev-note as a)`. */
export function describeStep(step: ScenarioStep, index: number): string {
  const n = `step ${index + 1}`;
  switch (step.step) {
    case 'add-commander':
      return `${n} (add-commander ${step.label})`;
    case 'command':
      return `${n} (command ${step.command.type} as ${step.as})`;
    case 'dev-action':
      return `${n} (dev-action ${step.action.type}${step.as === undefined ? '' : ` as ${step.as}`})`;
    case 'skip':
      return `${n} (skip)`;
    case 'expect':
      return `${n} (expect${step.as === undefined ? '' : ` as ${step.as}`})`;
  }
}

/**
 * Where `actual` differs from `expected`, or null if it matches. Objects need only the expected
 * keys; arrays must have the same length and match element for element; anything else must be
 * equal.
 */
export function subsetMismatch(expected: unknown, actual: unknown, path: string): string | null {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return `${path}: expected an array, got ${describe(actual)}`;
    if (actual.length !== expected.length) {
      return `${path}: expected ${expected.length} items, got ${actual.length}`;
    }
    for (let i = 0; i < expected.length; i++) {
      const mismatch = subsetMismatch(expected[i], actual[i], `${path}[${i}]`);
      if (mismatch !== null) return mismatch;
    }
    return null;
  }
  if (typeof expected === 'object' && expected !== null) {
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) {
      return `${path}: expected an object, got ${describe(actual)}`;
    }
    for (const [key, value] of Object.entries(expected)) {
      if (!Object.hasOwn(actual, key)) return `${path}.${key}: missing`;
      const mismatch = subsetMismatch(
        value,
        (actual as Record<string, unknown>)[key],
        `${path}.${key}`,
      );
      if (mismatch !== null) return mismatch;
    }
    return null;
  }
  return Object.is(expected, actual)
    ? null
    : `${path}: expected ${describe(expected)}, got ${describe(actual)}`;
}

function describe(value: unknown): string {
  return value === undefined ? 'nothing' : JSON.stringify(value);
}

/**
 * Runs a scenario from `baseTime` (integer epoch ms) with `rules` (by default the game's rules
 * with the dev system, since scenarios may use dev actions). `raw` is the parsed file: it is
 * validated and migrated first.
 */
export function runScenario(
  raw: unknown,
  baseTime: number,
  rules: GameRules = gameRules({ dev: true }),
): ScenarioResult {
  const fail = (error: ScenarioError): ScenarioResult => ({ ok: false, error });
  if (!RealTimestampSchema.safeParse(baseTime).success) {
    return fail({
      code: 'INVALID_TIME',
      step: null,
      message: `baseTime must be integer epoch ms (got ${baseTime}).`,
    });
  }
  const migrated = migrate(SCENARIO_DOCUMENT, raw);
  if (!migrated.ok) {
    const issue = migrated.error.issues?.[0];
    const where =
      issue === undefined ? '' : ` (at ${issue.path.join('.') || 'the top'}: ${issue.message})`;
    return fail({
      code: 'INVALID_SCENARIO',
      step: null,
      message: `${migrated.error.message}${where}`,
    });
  }
  const scenario = migrated.value;
  if (!GENERATORS.generatorFor(scenario.generatorVersion).ok) {
    return fail({
      code: 'UNKNOWN_GENERATOR',
      step: null,
      message: `No generator version ${scenario.generatorVersion}.`,
    });
  }

  let state = createGalaxyState(rootSeed(scenario.seed), scenario.generatorVersion, baseTime);
  let now = baseTime;
  const events: GameEvent[] = [];
  const commanders: Record<string, string> = {};

  /** Advances to `now`, keeping the timer events; an error message if timers failed. */
  const advance = (): string | null => {
    const advanced = advanceTo(state, now, rules.timerKinds);
    if (!advanced.ok) return advanced.error.message;
    // Logged as the API logs them (AR-0098), for the "while you were away" report.
    state = logEvents(advanced.state, advanced.events, rules.eventVisibility);
    events.push(...advanced.events);
    return null;
  };

  for (const [index, step] of scenario.steps.entries()) {
    const at = describeStep(step, index);
    const stepFail = (code: ScenarioErrorCode, message: string, rejection?: Rejection) =>
      fail({
        code,
        step: index + 1,
        message: `${at}: ${message}`,
        ...(rejection ? { rejection } : {}),
      });

    const timerError = advance();
    if (timerError !== null) return stepFail('TIMER_ERROR', timerError);

    const commanderOf = (label: string): string | null =>
      Object.hasOwn(commanders, label) ? (commanders[label] as string) : null;

    switch (step.step) {
      case 'add-commander': {
        if (commanderOf(step.label) !== null) {
          return stepFail('DUPLICATE_COMMANDER', `Commander ${step.label} was already added.`);
        }
        const id = scenarioCommanderId(step.label);
        commanders[step.label] = id;
        const added = addCommander(
          state,
          { commanderId: id, accountId: null, start: null, now },
          rules.startingParts,
        );
        if (!added.ok) return stepFail('REJECTED', added.rejection.message, added.rejection);
        state = added.state;
        break;
      }
      case 'command':
      case 'dev-action': {
        const actor = step.as === undefined ? null : commanderOf(step.as);
        if (step.as !== undefined && actor === null) {
          return stepFail('UNKNOWN_COMMANDER', `No Commander ${step.as} (add it first).`);
        }
        let result;
        if (step.step === 'command') {
          result = applyPlayerCommand(rules.commands, state, step.command, {
            now,
            commanderId: actor as string,
          });
        } else {
          if (rules.devActions === undefined) {
            return stepFail('NO_DEV_ACTIONS', 'These rules have no dev actions.');
          }
          result = applyAction(rules.devActions, state, step.action, { now, actorId: actor });
        }
        if (step.expectRejection !== undefined) {
          if (result.ok) {
            return stepFail(
              'REJECTED',
              `expected a ${step.expectRejection} rejection, but it was accepted.`,
            );
          }
          if (result.rejection.code !== step.expectRejection) {
            return stepFail(
              'REJECTED',
              `expected a ${step.expectRejection} rejection, got ${result.rejection.code}: ${result.rejection.message}`,
              result.rejection,
            );
          }
          break;
        }
        if (!result.ok) {
          return stepFail(
            'REJECTED',
            `rejected (${result.rejection.code}): ${result.rejection.message}`,
            result.rejection,
          );
        }
        state = logEvents(result.state, result.events, rules.eventVisibility);
        events.push(...result.events);
        break;
      }
      case 'skip': {
        now += devClockSkipMs(step.by);
        break;
      }
      case 'expect': {
        if (step.view !== undefined) {
          const id = commanderOf(step.as as string);
          if (id === null)
            return stepFail('UNKNOWN_COMMANDER', `No Commander ${step.as} (add it first).`);
          const view = viewFor(state, id, now, rules.views);
          if (!view.ok) return stepFail('VIEW_ERROR', view.error.message);
          const mismatch = subsetMismatch(step.view, view.view, 'view');
          if (mismatch !== null) return stepFail('EXPECTATION_FAILED', mismatch);
        }
        if (step.state !== undefined) {
          const mismatch = subsetMismatch(step.state, state, 'state');
          if (mismatch !== null) return stepFail('EXPECTATION_FAILED', mismatch);
        }
        break;
      }
    }
  }

  const timerError = advance();
  if (timerError !== null) {
    return fail({ code: 'TIMER_ERROR', step: null, message: `after the last step: ${timerError}` });
  }
  return { ok: true, scenario, state, events, now, skippedMs: now - baseTime, commanders };
}
