import { placedCommander } from '../galaxy/index.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  changeKind,
  changesFor,
  defineChangeKinds,
  entityPath,
  recordChange,
} from '../changes/index.js';
import type { GameEvent } from '../commands/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { MS_PER_DAY } from '../time/index.js';
import {
  BASE_VIEW_PARTS,
  defineEventVisibility,
  defineViewParts,
  eventsFor,
  viewFor,
  viewPart,
  VIEWS,
} from './index.js';

const T0 = 1_767_225_600_000;
const A = 'cmdr-a';
const B = 'cmdr-b';

// Stand-in data: each Commander has a private vault (changes on `commander:<id>`), and planting a
// flag on a body is public.
const kinds = defineChangeKinds({
  deposit: changeKind(z.object({ amount: z.number().int() }), (e) => e),
  'plant-flag': changeKind(z.object({ by: z.string() }), (e) => e),
});
const vault = (id: string) => entityPath(['commander', id]);
const moon = entityPath(['body', 'b-7']);

function galaxy(): GalaxyState {
  let state = createGalaxyState(rootSeed('views'), 1, T0);
  state = {
    ...state,
    commanders: { [A]: placedCommander(A, T0), [B]: placedCommander(B, T0 + 5) },
  };
  const record = (entity: string, kind: string, data: unknown) => {
    const result = recordChange(state, { entity, kind, data }, T0 + 10, kinds);
    if (!result.ok) throw new Error(result.error.message);
    state = result.value.state;
  };
  record(vault(A), 'deposit', { amount: 500 });
  record(vault(B), 'deposit', { amount: 9000 });
  record(moon, 'plant-flag', { by: B });
  return state;
}

const views = defineViewParts({
  ...BASE_VIEW_PARTS,
  vault: viewPart(z.strictObject({ total: z.number() }), (state, commanderId) => ({
    total: changesFor(state, vault(commanderId)).reduce(
      (sum, c) => sum + (c.data as { amount: number }).amount,
      0,
    ),
  })),
  flags: viewPart(z.array(z.strictObject({ body: z.string(), by: z.string() })), (state) =>
    changesFor(state, moon).map((c) => ({ body: c.entity, by: (c.data as { by: string }).by })),
  ),
});

describe('viewFor', () => {
  const state = galaxy();
  const now = T0 + 2 * MS_PER_DAY;

  it('builds the base view: galaxy info, own identity, interface and the time it was computed for', () => {
    const result = viewFor(state, A, now, VIEWS);
    expect(result).toEqual({
      ok: true,
      view: {
        galaxyId: state.galaxyId,
        commanderId: A,
        computedAt: now,
        gameDate: { year: 3, month: 1, day: 1, hour: 0, dayOfYear: 1 },
        parts: {
          galaxy: { galaxyId: state.galaxyId, createdAt: T0, commanderCount: 2 },
          self: { id: A, joinedAt: T0, status: 'active', start: null },
          interface: { stage: 'vessel', unlocks: [] },
          // Placed directly, the Commander has no milestones yet (they come at the first check).
          unlocks: {
            milestone: 0,
            unlocks: [],
            caps: {
              departmentLevel: 1,
              jumpStage: 1,
              cargoTier: 1,
              storageTier: 1,
              surveyCapability: 1,
              commsRange: 'system',
            },
            canBuildTranslocator: false,
          },
          report: { since: T0, events: [] },
        },
      },
    });
  });

  it('contains only registered parts', () => {
    const result = viewFor(state, A, now, views);
    expect(result.ok && Object.keys(result.view.parts).sort()).toEqual([
      'flags',
      'galaxy',
      'interface',
      'report',
      'self',
      'unlocks',
      'vault',
    ]);
    expect(result.ok && Object.keys(result.view).sort()).toEqual([
      'commanderId',
      'computedAt',
      'galaxyId',
      'gameDate',
      'parts',
    ]);
    const leaky = defineViewParts({
      self: viewPart(
        z.strictObject({ id: z.string() }),
        (s, id) => ({ id, secret: s.seed }) as { id: string },
      ),
    });
    const leaked = viewFor(state, A, now, leaky);
    expect(!leaked.ok && leaked.error.code).toBe('INVALID_VIEW');
  });

  it("never shows one Commander another's private data", () => {
    const a = viewFor(state, A, now, views);
    const b = viewFor(state, B, now, views);
    expect(a.ok && a.view.parts.vault).toEqual({ total: 500 });
    expect(b.ok && b.view.parts.vault).toEqual({ total: 9000 });
    expect(JSON.stringify(a)).not.toContain('9000');
    expect(JSON.stringify(a)).not.toContain(B + '"' + ',"joinedAt"');
    expect(a.ok && a.view.parts.self.id).toBe(A);
    expect(JSON.stringify(a)).not.toContain(JSON.stringify(state.seed));
  });

  it('shows public changes because a part includes them', () => {
    const a = viewFor(state, A, now, views);
    expect(a.ok && a.view.parts.flags).toEqual([{ body: moon, by: B }]);
  });

  it('is pure and deterministic', () => {
    const snapshot = JSON.stringify(state);
    expect(viewFor(state, A, now, views)).toEqual(viewFor(state, A, now, views));
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('refuses Commanders outside the galaxy and bad times', () => {
    const outsider = viewFor(state, 'cmdr-z', now, VIEWS);
    expect(!outsider.ok && outsider.error.code).toBe('NOT_IN_GALAXY');
    expect(viewFor(state, A, T0 - 1, VIEWS).ok).toBe(false);
    expect(viewFor(state, A, now + 0.5, VIEWS).ok).toBe(false);
    expect(viewFor(state, 'toString', now, VIEWS).ok).toBe(false);
  });
});

describe('eventsFor', () => {
  const state = galaxy();
  const event = (kind: string, commanderId: string | null, data: unknown = null): GameEvent => ({
    kind,
    data,
    at: T0,
    gameDate: { year: 1, month: 1, day: 1, hour: 0, dayOfYear: 1 },
    commanderId,
  });
  const events = [
    event('vault-deposit', A, { amount: 500 }),
    event('vault-deposit', B, { amount: 9000 }),
    event('flag-planted', B, { body: moon }),
    event('galaxy-founded', null),
    event('comet-passed', null),
  ];
  const visibility = defineEventVisibility({
    'flag-planted': () => true,
    'galaxy-founded': () => true,
  });

  it('gives each Commander only their own events by default', () => {
    expect(eventsFor(events, A, state)).toEqual([events[0]]);
    expect(eventsFor(events, B, state)).toEqual([events[1], events[2]]);
  });

  it("adds events others may perceive only through a rule, never another's private events", () => {
    const forA = eventsFor(events, A, state, visibility);
    expect(forA.map((e) => e.kind)).toEqual(['vault-deposit', 'flag-planted', 'galaxy-founded']);
    expect(JSON.stringify(forA)).not.toContain('9000');
    expect(eventsFor(events, B, state, visibility).map((e) => e.kind)).toEqual([
      'vault-deposit',
      'flag-planted',
      'galaxy-founded',
    ]);
  });

  it('ignores rules for inherited names', () => {
    expect(eventsFor([event('toString', B)], A, state, visibility)).toEqual([]);
  });
});
