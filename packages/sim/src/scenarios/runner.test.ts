import { describe, expect, it } from 'vitest';
import { gameRules } from '../rules/index.js';
import { galaxyIdFor } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { MS_PER_HOUR } from '../time/index.js';
import { runScenario, subsetMismatch } from './runner.js';
import { SCENARIO_DOCUMENT, type Scenario, type ScenarioStep } from './schema.js';
import { checkMigrationChain } from '../storage/index.js';
import { gameHours, toRealMs } from '../time/index.js';

/** 2026-01-01T00:00:00Z. */
const BASE = 1767225600000;

function scenario(steps: ScenarioStep[], extra: Partial<Scenario> = {}): Scenario {
  return {
    schemaVersion: 1,
    generatorVersion: 1,
    name: 'test-scenario',
    description: 'A scenario for the runner tests.',
    seed: 'scenario-tests',
    steps,
    ...extra,
  };
}

/** A sample with every step type. */
const EVERY_STEP: Scenario = scenario([
  { step: 'add-commander', label: 'a' },
  { step: 'add-commander', label: 'b' },
  { step: 'command', as: 'a', command: { type: 'dev-note', text: 'hello' } },
  {
    step: 'command',
    as: 'a',
    command: { type: 'dev-note', text: 'hello' },
    expectRejection: 'CONFLICT',
  },
  { step: 'command', as: 'a', command: { type: 'dev-schedule', label: 'ping', afterGameHours: 6 } },
  {
    step: 'expect',
    as: 'a',
    view: { parts: { devNotes: { notes: ['hello'], pendingTimers: [{ label: 'ping' }] } } },
  },
  { step: 'skip', by: { game: { hours: 6 } } },
  {
    step: 'dev-action',
    as: 'a',
    action: { type: 'add-dev-note', commanderId: 'commander-b', text: 'granted' },
  },
  {
    step: 'expect',
    as: 'a',
    view: { parts: { devNotes: { notes: ['hello', 'timer: ping'], pendingTimers: [] } } },
  },
  { step: 'expect', as: 'b', view: { parts: { devNotes: { notes: ['granted'] } } } },
  { step: 'expect', state: { commanders: { 'commander-a': { id: 'commander-a' } } } },
]);

/** The pending timers' kinds and owners, leaving out the heads' departures (AR-0106). */
const pendingBesidesHeads = (timers: readonly { kind: string; owner: string | null }[]) =>
  timers
    // Head departures (AR-0106), the food clock (AR-0164) and cryo upkeep (AR-0165) run for every
    // Commander.
    .filter((t) => !['head-departure', 'food-runs-out', 'cryo-upkeep'].includes(t.kind))
    .map(({ kind, owner }) => ({ kind, owner }));

describe('runScenario', () => {
  it('runs every step type and produces the expected state', () => {
    const run = runScenario(EVERY_STEP, BASE);
    if (!run.ok) throw new Error(run.error.message);
    const skipped = Math.ceil(toRealMs(gameHours(6)));
    expect(run.now).toBe(BASE + skipped);
    expect(run.skippedMs).toBe(skipped);
    expect(run.commanders).toEqual({ a: 'commander-a', b: 'commander-b' });
    expect(run.state.galaxyId).toBe(galaxyIdFor(rootSeed('scenario-tests')));
    expect(run.state.createdAt).toBe(BASE);
    expect(run.state.advancedTo).toBe(run.now);
    expect(Object.keys(run.state.commanders)).toEqual(['commander-a', 'commander-b']);
    expect(run.events.map((e) => e.kind)).toEqual([
      'dev-note-added',
      'dev-timer-scheduled',
      'dev-timer-fired',
      'dev',
      'dev-note-added',
    ]);
    // Each Commander's neglect decay timer (AR-0097) is all that's left, besides their heads'.
    expect(pendingBesidesHeads(run.state.timers)).toEqual([
      { kind: 'neglect-decay', owner: 'commander-a' },
      { kind: 'neglect-decay', owner: 'commander-b' },
    ]);
  });

  it('resolves timers that end after the last step', () => {
    const run = runScenario(
      scenario([
        { step: 'add-commander', label: 'a' },
        {
          step: 'command',
          as: 'a',
          command: { type: 'dev-schedule', label: 'late', afterGameHours: 2 },
        },
        { step: 'skip', by: { real: { hours: 1 } } },
      ]),
      BASE,
    );
    if (!run.ok) throw new Error(run.error.message);
    expect(run.now).toBe(BASE + MS_PER_HOUR);
    expect(pendingBesidesHeads(run.state.timers)).toEqual([
      { kind: 'neglect-decay', owner: 'commander-a' },
    ]);
    expect(run.events.at(-1)?.kind).toBe('dev-timer-fired');
  });

  it('is deterministic: the same scenario and base time give identical results', () => {
    const first = runScenario(EVERY_STEP, BASE);
    const second = runScenario(JSON.parse(JSON.stringify(EVERY_STEP)), BASE);
    expect(second).toEqual(first);
  });

  it('starts wherever it is loaded: a later base time shifts every time by the same amount', () => {
    const early = runScenario(EVERY_STEP, BASE);
    const late = runScenario(EVERY_STEP, BASE + 1000);
    if (!early.ok || !late.ok) throw new Error('both runs should pass');
    expect(late.now - early.now).toBe(1000);
    expect(late.state.sequence).toBe(early.state.sequence);
  });

  it('accepts the parsed JSON of a scenario file', () => {
    const run = runScenario(JSON.parse(JSON.stringify(EVERY_STEP)), BASE);
    expect(run.ok).toBe(true);
  });
});

describe('runScenario failures name the step', () => {
  const fails = (steps: ScenarioStep[], rules = gameRules({ dev: true })) => {
    const run = runScenario(scenario(steps), BASE, rules);
    if (run.ok) throw new Error('expected the scenario to fail');
    return run.error;
  };

  it('a rejected command', () => {
    const error = fails([
      { step: 'add-commander', label: 'a' },
      { step: 'command', as: 'a', command: { type: 'dev-note', text: 'x' } },
      { step: 'command', as: 'a', command: { type: 'dev-note', text: 'x' } },
    ]);
    expect(error).toMatchObject({ code: 'REJECTED', step: 3, rejection: { code: 'CONFLICT' } });
    expect(error.message).toMatch(/^step 3 \(command dev-note as a\): rejected \(CONFLICT\)/);
  });

  it('a command that was expected to be rejected but was accepted', () => {
    const error = fails([
      { step: 'add-commander', label: 'a' },
      {
        step: 'command',
        as: 'a',
        command: { type: 'dev-note', text: 'x' },
        expectRejection: 'CONFLICT',
      },
    ]);
    expect(error).toMatchObject({ code: 'REJECTED', step: 2 });
    expect(error.message).toContain('expected a CONFLICT rejection, but it was accepted');
  });

  it('a rejection with the wrong code', () => {
    const error = fails([
      { step: 'add-commander', label: 'a' },
      {
        step: 'command',
        as: 'a',
        command: { type: 'dev-note', text: '' },
        expectRejection: 'CONFLICT',
      },
    ]);
    expect(error).toMatchObject({ code: 'REJECTED', step: 2, rejection: { code: 'VALIDATION' } });
  });

  it('an unknown command type', () => {
    const error = fails([
      { step: 'add-commander', label: 'a' },
      { step: 'command', as: 'a', command: { type: 'no-such-command' } },
    ]);
    expect(error).toMatchObject({
      code: 'REJECTED',
      step: 2,
      rejection: { code: 'UNKNOWN_COMMAND' },
    });
  });

  it('a failed expectation, with the path that differs', () => {
    const error = fails([
      { step: 'add-commander', label: 'a' },
      { step: 'expect', as: 'a', view: { parts: { devNotes: { notes: ['missing'] } } } },
    ]);
    expect(error).toMatchObject({ code: 'EXPECTATION_FAILED', step: 2 });
    expect(error.message).toBe(
      'step 2 (expect as a): view.parts.devNotes.notes: expected 1 items, got 0',
    );
  });

  it('a Commander that was never added, or added twice', () => {
    expect(
      fails([{ step: 'command', as: 'ghost', command: { type: 'dev-note', text: 'x' } }]),
    ).toMatchObject({
      code: 'UNKNOWN_COMMANDER',
      step: 1,
    });
    expect(
      fails([
        { step: 'add-commander', label: 'a' },
        { step: 'add-commander', label: 'a' },
      ]),
    ).toMatchObject({ code: 'DUPLICATE_COMMANDER', step: 2 });
  });

  it('a rejected dev action, and dev actions without the dev rules', () => {
    expect(
      fails([
        {
          step: 'dev-action',
          action: { type: 'add-dev-note', commanderId: 'commander-x', text: 'x' },
        },
      ]),
    ).toMatchObject({ code: 'REJECTED', step: 1, rejection: { code: 'NOT_FOUND' } });
    expect(
      fails(
        [
          {
            step: 'dev-action',
            action: { type: 'add-dev-note', commanderId: 'commander-x', text: 'x' },
          },
        ],
        gameRules({ dev: false }),
      ),
    ).toMatchObject({ code: 'NO_DEV_ACTIONS', step: 1 });
  });

  it('an invalid file, before any step', () => {
    const run = runScenario({ ...EVERY_STEP, seed: undefined }, BASE);
    expect(run).toMatchObject({ ok: false, error: { code: 'INVALID_SCENARIO', step: null } });
    if (!run.ok) expect(run.error.message).toContain('seed');
    const badStep = runScenario({ ...EVERY_STEP, steps: [{ step: 'teleport' }] }, BASE);
    expect(badStep).toMatchObject({ ok: false, error: { code: 'INVALID_SCENARIO' } });
  });

  it('an unknown generator version or an invalid base time', () => {
    expect(runScenario(scenario([], { generatorVersion: 99 }), BASE)).toMatchObject({
      ok: false,
      error: { code: 'UNKNOWN_GENERATOR' },
    });
    expect(runScenario(EVERY_STEP, 1.5)).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TIME' },
    });
  });
});

describe('subsetMismatch', () => {
  it('matches objects by the expected keys only, arrays element for element', () => {
    expect(subsetMismatch({ a: 1 }, { a: 1, b: 2 }, 'x')).toBeNull();
    expect(subsetMismatch({ a: [1, { b: 2 }] }, { a: [1, { b: 2, c: 3 }] }, 'x')).toBeNull();
    expect(subsetMismatch({ a: 1 }, { a: 2 }, 'x')).toBe('x.a: expected 1, got 2');
    expect(subsetMismatch({ a: 1 }, {}, 'x')).toBe('x.a: missing');
    expect(subsetMismatch([1], [1, 2], 'x')).toBe('x: expected 1 items, got 2');
    expect(subsetMismatch({ a: {} }, { a: [] }, 'x')).toBe('x.a: expected an object, got []');
    expect(subsetMismatch(null, null, 'x')).toBeNull();
  });
});

describe('the scenario format', () => {
  it('is a versioned document type with a valid migration chain', () => {
    expect(checkMigrationChain(SCENARIO_DOCUMENT)).toEqual([]);
  });
});
