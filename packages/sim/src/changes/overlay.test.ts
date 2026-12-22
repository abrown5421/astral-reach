import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createGalaxyState, GalaxyStateSchema, type GalaxyState } from '../galaxy/index.js';
import { createRng, type Seed } from '../rng/index.js';
import { bodySeed, rootSeed } from '../seed/index.js';
import {
  applyChanges,
  changeKind,
  changesFor,
  defineChangeKinds,
  entityPath,
  EntityPathSchema,
  recordChange,
  viewEntity,
  type Change,
  type ChangeKinds,
} from './index.js';

// A stand-in generator: a body's minerals and (initially empty) structures from its seed.
interface Body {
  readonly name: string;
  readonly minerals: Readonly<Record<string, number>>;
  readonly structures: readonly string[];
}
function generateBody(seed: Seed, name: string): Body {
  const rng = createRng(seed);
  return { name, minerals: { iron: rng.nextInt(10, 99), ice: rng.nextInt(0, 50) }, structures: [] };
}

// Stand-in change kinds: add, modify and remove.
const kinds: ChangeKinds = defineChangeKinds({
  'add-structure': changeKind(
    z.object({ structure: z.string().min(1) }),
    (entity, { structure }) => {
      const body = entity as Body;
      return { ...body, structures: [...body.structures, structure] };
    },
  ),
  'mine-mineral': changeKind(
    z.object({ mineral: z.string(), amount: z.number().int().positive() }),
    (entity, { mineral, amount }) => {
      const body = entity as Body;
      const left = Math.max(0, (body.minerals[mineral] ?? 0) - amount);
      return { ...body, minerals: { ...body.minerals, [mineral]: left } };
    },
  ),
  'remove-structure': changeKind(z.object({ structure: z.string() }), (entity, { structure }) => {
    const body = entity as Body;
    return { ...body, structures: body.structures.filter((s) => s !== structure) };
  }),
  explode: changeKind(z.object({}), () => {
    throw new Error('boom');
  }),
});

const NOW = 1_767_225_600_000;
const galaxySeed = rootSeed('overlay');
const bodyA = entityPath(['sector', 's-0'], ['system', 'sys-1'], ['body', 'b-1']);
const bodyB = entityPath(['sector', 's-0'], ['system', 'sys-1'], ['body', 'b-2']);
const baseA = generateBody(bodySeed(galaxySeed, 'b-1'), 'A');
const baseB = generateBody(bodySeed(galaxySeed, 'b-2'), 'B');

function record(
  state: GalaxyState,
  entity: string,
  kind: string,
  data: unknown,
  at = NOW,
): GalaxyState {
  const result = recordChange(state, { entity, kind, data }, at, kinds);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.state;
}

function scripted(): GalaxyState {
  let state = createGalaxyState(galaxySeed, 1, NOW);
  state = record(state, bodyA, 'add-structure', { structure: 'mine' });
  state = record(state, bodyB, 'add-structure', { structure: 'outpost' });
  state = record(state, bodyA, 'mine-mineral', { mineral: 'iron', amount: 5 });
  state = record(state, bodyA, 'add-structure', { structure: 'refinery' });
  state = record(state, bodyA, 'remove-structure', { structure: 'mine' });
  return state;
}

describe('entity paths', () => {
  it('builds and validates paths', () => {
    expect(bodyA).toBe('sector:s-0/system:sys-1/body:b-1');
    expect(EntityPathSchema.safeParse('sector:s-0').success).toBe(true);
    for (const bad of ['', 'sector', 'sector:', 'Sector:s-0', 'sector:s 0', 'sector:s-0/']) {
      expect(EntityPathSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe('the overlay', () => {
  const state = scripted();

  it('gives the generated base plus recorded changes', () => {
    const view = viewEntity(state, bodyA, baseA, kinds);
    expect(view).toEqual({
      ok: true,
      value: {
        name: 'A',
        minerals: { ...baseA.minerals, iron: (baseA.minerals.iron as number) - 5 },
        structures: ['refinery'],
      },
    });
  });

  it('applies only the requested entity’s changes', () => {
    expect(viewEntity(state, bodyB, baseB, kinds)).toEqual({
      ok: true,
      value: { ...baseB, structures: ['outpost'] },
    });
    const untouched = entityPath(['body', 'b-9']);
    expect(viewEntity(state, untouched, baseA, kinds)).toEqual({ ok: true, value: baseA });
    const all = Object.values(state.changes).flat();
    expect(applyChanges(baseB, bodyB, all, kinds)).toEqual(viewEntity(state, bodyB, baseB, kinds));
  });

  it('applies in sequence order, whatever order the list is in', () => {
    const changes = [...changesFor(state, bodyA)];
    const reversed = [...changes].reverse();
    expect(applyChanges(baseA, bodyA, reversed, kinds)).toEqual(
      applyChanges(baseA, bodyA, changes, kinds),
    );
    // Order matters: removing before adding leaves the structure.
    const removeFirst: Change[] = [
      { ...(changes[3] as Change), sequence: 0 },
      { ...(changes[0] as Change), sequence: 1 },
    ];
    const view = applyChanges(baseA, bodyA, removeFirst, kinds);
    expect(view.ok && view.value.structures).toEqual(['mine']);
  });

  it('never changes the base and gives the same result every time', () => {
    const frozen = Object.freeze({ ...baseA, minerals: Object.freeze({ ...baseA.minerals }) });
    const snapshot = JSON.stringify(frozen);
    const first = viewEntity(state, bodyA, frozen, kinds);
    expect(JSON.stringify(frozen)).toBe(snapshot);
    expect(viewEntity(state, bodyA, frozen, kinds)).toEqual(first);
  });
});

describe('recording changes', () => {
  it('indexes changes by entity, in sequence order, with deterministic IDs', () => {
    const state = scripted();
    expect(Object.keys(state.changes)).toEqual([bodyA, bodyB]);
    expect(changesFor(state, bodyA).map((c) => [c.id, c.sequence, c.kind])).toEqual([
      ['change-0', 0, 'add-structure'],
      ['change-2', 2, 'mine-mineral'],
      ['change-3', 3, 'add-structure'],
      ['change-4', 4, 'remove-structure'],
    ]);
    expect(state.sequence).toBe(5);
    expect(scripted()).toEqual(state);
  });

  it('keeps the state valid and serializable', () => {
    const state = scripted();
    expect(GalaxyStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('does not change the input state', () => {
    const before = createGalaxyState(galaxySeed, 1, NOW);
    const snapshot = JSON.stringify(before);
    record(before, bodyA, 'add-structure', { structure: 'mine' });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it('records the time it is given', () => {
    const state = record(
      createGalaxyState(galaxySeed, 1, NOW),
      bodyA,
      'add-structure',
      { structure: 'x' },
      NOW + 5,
    );
    expect(changesFor(state, bodyA)[0]?.at).toBe(NOW + 5);
  });
});

describe('errors', () => {
  const empty = createGalaxyState(galaxySeed, 1, NOW);

  it('rejects unknown kinds with a typed error', () => {
    const result = recordChange(empty, { entity: bodyA, kind: 'terraform', data: {} }, NOW, kinds);
    expect(!result.ok && result.error.code).toBe('UNKNOWN_KIND');
    const inherited = recordChange(
      empty,
      { entity: bodyA, kind: 'toString', data: {} },
      NOW,
      kinds,
    );
    expect(!inherited.ok && inherited.error.code).toBe('UNKNOWN_KIND');
    const stored: Change = {
      id: 'change-0',
      entity: bodyA,
      kind: 'terraform',
      data: {},
      sequence: 0,
      at: NOW,
    };
    const applied = applyChanges(baseA, bodyA, [stored], kinds);
    expect(!applied.ok && [applied.error.code, applied.error.changeId]).toEqual([
      'UNKNOWN_KIND',
      'change-0',
    ]);
  });

  it('rejects invalid data and entity paths', () => {
    const data = recordChange(
      empty,
      { entity: bodyA, kind: 'mine-mineral', data: { mineral: 'iron', amount: -1 } },
      NOW,
      kinds,
    );
    expect(!data.ok && data.error.code).toBe('INVALID_DATA');
    const entity = recordChange(
      empty,
      { entity: 'not a path', kind: 'add-structure', data: { structure: 'x' } },
      NOW,
      kinds,
    );
    expect(!entity.ok && entity.error.code).toBe('INVALID_ENTITY');
  });

  it('reports a change whose apply throws', () => {
    const state = record(empty, bodyA, 'explode', {});
    const view = viewEntity(state, bodyA, baseA, kinds);
    expect(!view.ok && view.error.code).toBe('APPLY_FAILED');
  });
});
