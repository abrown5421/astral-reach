import { placedCommander } from '../galaxy/index.js';
import { describe, expect, it } from 'vitest';
import { applyCommand, defineCommandRegistry } from '../commands/index.js';
import { DEV_ACTIONS, DEV_COMMAND_DEFINITIONS, devNotesOf } from '../dev/dev.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import {
  actionJsonSchema,
  applyAction,
  defineAction,
  defineActionRegistry,
  type ActionDefinition,
} from './framework.js';

const T0 = 1_767_225_600_000;

function galaxy(): GalaxyState {
  const state = createGalaxyState(rootSeed('actions-test'), 1, T0);
  return { ...state, commanders: { a: placedCommander('a', T0) } };
}

describe('applyAction', () => {
  it('applies a dev action with its channel event first, moving the sequence on', () => {
    const state = galaxy();
    const result = applyAction(
      DEV_ACTIONS,
      state,
      {
        type: 'add-dev-note',
        commanderId: 'a',
        text: 'granted',
      },
      { now: T0 },
    );
    if (!result.ok) throw new Error(result.rejection.message);
    expect(devNotesOf(result.state, 'a')).toEqual(['granted']);
    expect(result.state.sequence).toBeGreaterThan(state.sequence);
    expect(result.events.map((e) => [e.kind, e.commanderId, e.data])).toEqual([
      ['dev', null, { action: 'add-dev-note', payload: { commanderId: 'a', text: 'granted' } }],
      ['dev-note-added', 'a', { text: 'granted' }],
    ]);
    expect(devNotesOf(state, 'a')).toEqual([]);
  });

  it("addresses the channel event to the action's sender, if any", () => {
    const result = applyAction(
      DEV_ACTIONS,
      galaxy(),
      { type: 'add-dev-note', commanderId: 'a', text: 'x' },
      { now: T0, actorId: 'a' },
    );
    expect(result.ok && result.events[0]?.commanderId).toBe('a');
  });

  it('is deterministic, on its own random stream', () => {
    const draws: Record<string, number[]> = {};
    const record = (stream: string) =>
      defineActionRegistry('dev', [
        defineAction('draw', {}, (state, _action, { rng }) => {
          (draws[stream] ??= []).push(rng.nextUint32());
          return { state, events: [] };
        }),
      ]);
    for (const key of ['first', 'second']) {
      const result = applyAction(record(key), galaxy(), { type: 'draw' }, { now: T0 });
      expect(result.ok).toBe(true);
    }
    expect(draws['first']).toEqual(draws['second']);
  });

  it('refuses unknown actions, bad payloads, missing Commanders and times before the state', () => {
    const codes = [
      applyAction(DEV_ACTIONS, galaxy(), { type: 'nope' }, { now: T0 }),
      applyAction(DEV_ACTIONS, galaxy(), { type: 'add-dev-note', commanderId: 'a' }, { now: T0 }),
      applyAction(
        DEV_ACTIONS,
        galaxy(),
        { type: 'add-dev-note', commanderId: 'zed', text: 'x' },
        { now: T0 },
      ),
      applyAction(
        DEV_ACTIONS,
        galaxy(),
        { type: 'add-dev-note', commanderId: 'a', text: 'x' },
        { now: T0 - 1 },
      ),
    ].map((result) => (result.ok ? 'ok' : result.rejection.code));
    expect(codes).toEqual(['UNKNOWN_COMMAND', 'VALIDATION', 'NOT_FOUND', 'INVALID_CONTEXT']);
  });

  it('keeps actions and commands apart', () => {
    const commands = defineCommandRegistry(DEV_COMMAND_DEFINITIONS);
    const asCommand = applyCommand(
      commands,
      galaxy(),
      { type: 'add-dev-note', commanderId: 'a', text: 'x' },
      { now: T0, commanderId: 'a' },
    );
    expect(asCommand.ok ? 'ok' : asCommand.rejection.code).toBe('UNKNOWN_COMMAND');
    const asAction = applyAction(
      DEV_ACTIONS,
      galaxy(),
      { type: 'dev-note', text: 'x' },
      { now: T0 },
    );
    expect(asAction.ok ? 'ok' : asAction.rejection.code).toBe('UNKNOWN_COMMAND');
  });

  it('refuses a duplicate registration and badly named types', () => {
    const one = defineAction('one', {}, (state) => ({ state, events: [] }));
    expect(() => defineActionRegistry('dev', [one, one])).toThrow(/registered twice/);
    expect(() => defineAction('Bad_Name', {}, (state) => ({ state, events: [] }))).toThrow();
  });
});

describe('actionJsonSchema', () => {
  it('describes each dev action as JSON Schema, for generated forms', () => {
    const note = actionJsonSchema(DEV_ACTIONS.definitions['add-dev-note'] as ActionDefinition);
    expect(note).toMatchObject({
      type: 'object',
      properties: { type: { const: 'add-dev-note' }, text: { type: 'string', maxLength: 200 } },
      required: expect.arrayContaining(['type', 'commanderId', 'text']),
    });
    const unlock = actionJsonSchema(
      DEV_ACTIONS.definitions['grant-dev-unlock'] as ActionDefinition,
    );
    expect(unlock).toMatchObject({
      properties: { stage: { enum: ['vessel', 'home-system', 'sector', 'galactic'] } },
    });
    expect((unlock as { required: string[] }).required).not.toContain('stage');
  });
});
