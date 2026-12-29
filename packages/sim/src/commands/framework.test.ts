import { placedCommander } from '../galaxy/index.js';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { createGalaxyState, nextId, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { MS_PER_DAY } from '../time/index.js';
import {
  applyCommand,
  defineCommand,
  defineCommandRegistry,
  reject,
  type CommandOf,
  type GameEvent,
} from './index.js';

// Test commands (kept in tests, AR-0009).
const joinGalaxy = defineCommand('join-galaxy', {}, (state, _command, { now, commanderId }) => {
  if (Object.hasOwn(state.commanders, commanderId))
    return reject('CONFLICT', 'Already in this galaxy.');
  return {
    state: {
      ...state,
      commanders: { ...state.commanders, [commanderId]: placedCommander(commanderId, now) },
    },
    events: [{ kind: 'commander-joined', data: { commanderId } }],
  };
});

const rollDice = defineCommand(
  'roll-dice',
  { sides: z.number().int().min(2).max(100), count: z.number().int().min(1).max(10) },
  (state, { sides, count }, { rng, commanderId }) => {
    if (!Object.hasOwn(state.commanders, commanderId))
      return reject('NOT_ALLOWED', 'Join the galaxy first.');
    const rolls = Array.from({ length: count }, () => rng.nextInt(1, sides));
    const { id, state: next } = nextId(state, 'roll');
    return {
      state: next,
      events: [
        { kind: 'dice-rolled', data: { id, rolls } },
        { kind: 'galaxy-noise', commanderId: null },
      ],
    };
  },
);

const mutates = defineCommand('mutate', {}, (state) => {
  (state as { stateVersion: number }).stateVersion = 99;
  return { state, events: [] };
});

const breaks = defineCommand('break-state', {}, (state) => ({
  state: { ...state, sequence: -1 },
  events: [],
}));

const registry = defineCommandRegistry([joinGalaxy, rollDice, mutates, breaks]);

const NOW = 1_767_225_600_000;
const ME = 'cmdr-1';
const fresh = (): GalaxyState => createGalaxyState(rootSeed('commands'), 1, NOW);

function joined(): GalaxyState {
  const result = applyCommand(
    registry,
    fresh(),
    { type: 'join-galaxy' },
    { now: NOW, commanderId: ME },
  );
  if (!result.ok) throw new Error(result.rejection.message);
  return result.state;
}

describe('valid commands', () => {
  it('return a new state plus events, leaving the old state unchanged', () => {
    const before = fresh();
    const snapshot = JSON.stringify(before);
    const result = applyCommand(
      registry,
      before,
      { type: 'join-galaxy' },
      { now: NOW + 5, commanderId: ME },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(result.state).not.toBe(before);
    expect(result.state.commanders).toEqual({ [ME]: placedCommander(ME, NOW + 5) });
    expect(result.state.sequence).toBe(before.sequence + 1);
    expect(result.events).toEqual<GameEvent[]>([
      {
        kind: 'commander-joined',
        data: { commanderId: ME },
        at: NOW + 5,
        gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
        commanderId: ME,
      },
    ]);
  });

  it('give events the game date and the right Commander', () => {
    const result = applyCommand(
      registry,
      joined(),
      { type: 'roll-dice', sides: 6, count: 3 },
      { now: NOW + MS_PER_DAY, commanderId: ME },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.events.map((e) => [e.kind, e.commanderId, e.gameDate.year])).toEqual([
      ['dice-rolled', ME, 2],
      ['galaxy-noise', null, 2],
    ]);
  });
});

describe('determinism', () => {
  it('the same state, command and context always give the same result', () => {
    const run = () =>
      applyCommand(
        registry,
        joined(),
        { type: 'roll-dice', sides: 20, count: 5 },
        { now: NOW + 1000, commanderId: ME },
      );
    expect(run()).toEqual(run());
  });

  it('each command gets its own random stream', () => {
    const first = applyCommand(
      registry,
      joined(),
      { type: 'roll-dice', sides: 100, count: 5 },
      { now: NOW, commanderId: ME },
    );
    if (!first.ok) throw new Error('rejected');
    const second = applyCommand(
      registry,
      first.state,
      { type: 'roll-dice', sides: 100, count: 5 },
      { now: NOW, commanderId: ME },
    );
    if (!second.ok) throw new Error('rejected');
    const rolls = (r: typeof first) =>
      r.ok ? (r.events[0]?.data as { rolls: number[] }).rolls : [];
    expect(rolls(first)).not.toEqual(rolls(second));
  });
});

describe('rejections', () => {
  const expectRejection = (result: ReturnType<typeof applyCommand>, code: string) => {
    expect(result.ok).toBe(false);
    expect(!result.ok && result.rejection.code).toBe(code);
  };

  it('reject invalid commands and leave the state unchanged', () => {
    const state = joined();
    const snapshot = JSON.stringify(state);
    const bad = applyCommand(
      registry,
      state,
      { type: 'roll-dice', sides: 1, count: 3 },
      { now: NOW, commanderId: ME },
    );
    expectRejection(bad, 'VALIDATION');
    expect(!bad.ok && bad.rejection.issues?.length).toBeGreaterThan(0);
    expectRejection(
      applyCommand(
        registry,
        state,
        { type: 'roll-dice', sides: 6, count: 1, extra: true },
        { now: NOW, commanderId: ME },
      ),
      'VALIDATION',
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('reject unknown commands', () => {
    const state = fresh();
    for (const raw of [
      null,
      'join-galaxy',
      {},
      { type: 'warp' },
      { type: 'toString' },
      { type: 5 },
    ]) {
      expectRejection(
        applyCommand(registry, state, raw, { now: NOW, commanderId: ME }),
        'UNKNOWN_COMMAND',
      );
    }
  });

  it('pass on handler rejections', () => {
    expectRejection(
      applyCommand(registry, joined(), { type: 'join-galaxy' }, { now: NOW, commanderId: ME }),
      'CONFLICT',
    );
    expectRejection(
      applyCommand(
        registry,
        fresh(),
        { type: 'roll-dice', sides: 6, count: 1 },
        { now: NOW, commanderId: ME },
      ),
      'NOT_ALLOWED',
    );
  });

  it('reject a bad context', () => {
    const state = fresh();
    expectRejection(
      applyCommand(registry, state, { type: 'join-galaxy' }, { now: NOW + 0.5, commanderId: ME }),
      'INVALID_CONTEXT',
    );
    expectRejection(
      applyCommand(registry, state, { type: 'join-galaxy' }, { now: NOW, commanderId: '' }),
      'INVALID_CONTEXT',
    );
    expectRejection(
      applyCommand(registry, state, { type: 'join-galaxy' }, { now: NOW - 1, commanderId: ME }),
      'INVALID_CONTEXT',
    );
  });

  it('catch handlers that mutate the state or return an invalid one', () => {
    const state = fresh();
    expectRejection(
      applyCommand(registry, state, { type: 'mutate' }, { now: NOW, commanderId: ME }),
      'HANDLER_ERROR',
    );
    expect(state.stateVersion).toBe(0);
    expectRejection(
      applyCommand(registry, state, { type: 'break-state' }, { now: NOW, commanderId: ME }),
      'HANDLER_ERROR',
    );
  });
});

describe('the registry', () => {
  it('rejects duplicate and badly named commands', () => {
    expect(() => defineCommandRegistry([joinGalaxy, joinGalaxy])).toThrow(/twice/);
    expect(() => defineCommand('Join_Galaxy', {}, (state) => ({ state, events: [] }))).toThrow();
  });

  it('types commands from their schemas', () => {
    type Command = CommandOf<typeof registry>;
    expectTypeOf<Extract<Command, { type: 'roll-dice' }>>().toEqualTypeOf<{
      type: 'roll-dice';
      sides: number;
      count: number;
    }>();
    expect(registry.schema.safeParse({ type: 'roll-dice', sides: 6, count: 2 }).success).toBe(true);
    expect(registry.schema.safeParse({ type: 'nope' }).success).toBe(false);
  });
});
