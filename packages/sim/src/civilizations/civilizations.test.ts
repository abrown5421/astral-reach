// Breakaways and Successor States (AR-0128; 0082 56d, 56e): Breakaways appear as NPC civilizations,
// Hostile at first, and come back as conquered peoples; a Crisis that ends the game makes a
// Successor State, public and in the galaxy's history, and the fallen Commander's commands stop.

import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { recordVisit } from '../commanders/index.js';
import {
  applyFavorChanges,
  favorOf,
  favorWith,
  internalFactionType,
  peopleFavor,
} from '../favor/index.js';
import { favorTier } from '../favor/tiers.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { renderTemplate, TEMPLATES, textSeed, type TextRequest } from '../text/index.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import {
  BREAKAWAY_ENDED_EVENT,
  BREAKAWAY_FORMED_EVENT,
  CIVILIZATIONS_PART,
  commanderEnd,
  endBreakaway,
  formBreakaway,
  formSuccessorState,
  galaxyHistoryEntryFacts,
  npcCivilizationNameTexts,
  SUCCESSOR_STATE_FORMED_EVENT,
  type HistoryEntry,
} from './index.js';

const rules = gameRules({ dev: false });

const two = () => departmentsGalaxy('civilizations', ['a', 'b']);

describe('Breakaways (0082 56d)', () => {
  it('form an NPC civilization, Hostile toward the Commander, in the history', () => {
    const formed = formBreakaway(two(), 'a', ['holding-7'], T0);
    const civilization = formed.state.civilizations[formed.id];
    expect(civilization).toMatchObject({
      kind: 'breakaway',
      fromCommanderId: 'a',
      holdingIds: ['holding-7'],
      formedAt: T0,
    });
    const record = favorOf(formed.state, 'a').holders[formed.id];
    expect(record?.kind).toBe('npc-faction');
    expect(favorTier(record?.value as number)).toBe('hostile');
    expect(tuning.favor.breakawayStartingFavor.source).toEqual({ question: 'Q108' });
    expect(formed.state.history).toEqual([
      expect.objectContaining({ kind: 'breakaway', commanderId: 'a', civilizationId: formed.id }),
    ]);
    expect(formed.events.map((e) => e.kind)).toEqual([BREAKAWAY_FORMED_EVENT]);
  });

  it('are listed, and named inline, for the Commander they left only', () => {
    const { state, id } = formBreakaway(two(), 'a', [], T0);
    const own = CIVILIZATIONS_PART.build(state, 'a', T0);
    const other = CIVILIZATIONS_PART.build(state, 'b', T0);
    expect(own.civilizations.map((c) => c.id)).toEqual([id]);
    expect(other.civilizations).toEqual([]);
    // The history is public.
    expect(other.history).toHaveLength(1);
    expect(npcCivilizationNameTexts(state, 'a', T0).map((r) => r.slot.subjectId)).toEqual([id]);
    expect(npcCivilizationNameTexts(state, 'b', T0)).toEqual([]);
  });

  it('come back by Reintegration or conquest as a conquered people', () => {
    const { state, id } = formBreakaway(two(), 'a', [], T0);
    const back = endBreakaway(state, id, 'conquest', T0 + MS_PER_DAY);
    expect(back.state.civilizations[id]).toMatchObject({
      endedAt: T0 + MS_PER_DAY,
      endedBy: 'conquest',
    });
    const holders = Object.keys(favorOf(back.state, 'a').holders);
    expect(holders).not.toContain(id);
    expect(holders.some((h) => internalFactionType(h) === 'conquered')).toBe(true);
    expect(back.events.map((e) => e.kind)).toContain(BREAKAWAY_ENDED_EVENT);
    expect(() => endBreakaway(back.state, id, 'reintegration', T0)).toThrow();
  });
});

/** Every internal faction changed by `delta`, deliberately. */
function shift(state: GalaxyState, delta: number, now: number) {
  const changes = Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([holderId]) => ({ holderId, delta }));
  return applyFavorChanges(state, 'a', changes, { source: 'deliberate', reason: 'test', now });
}

/** Keeps a's people Hated: every 60 game days, −20 with every faction. */
const DRAIN = 'test-deliberate-drain';
const drainKinds = defineTimerKinds({
  [DRAIN]: timerKind(z.null(), (state, _timer, { now }) => {
    const changed = shift(state, -20, now);
    const next = scheduleTimer(
      changed.state,
      { kind: DRAIN, duration: gameDays(60), payload: null, owner: 'a' },
      now,
      drainKinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: changed.events };
  }),
});
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: defineTimerKinds({ ...rules.timerKinds, ...drainKinds }),
};

/** a's people driven to Hated at T0 and held there, a's Final Warning seen, then a day on. */
function fallen(): { readonly state: GalaxyState; readonly kinds: readonly string[] } {
  let state = two();
  for (let i = 0; i < 4; i += 1) state = shift(state, -100, T0).state;
  const scheduled = scheduleTimer(
    state,
    { kind: DRAIN, duration: gameDays(60), payload: null, owner: 'a' },
    T0,
    drainKinds,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  const seen = T0 + 2 * MS_PER_DAY + MS_PER_HOUR;
  const warned = recordVisit(advance(world, scheduled.state, seen).state, 'a', seen);
  const after = advance(world, warned, seen + 2 * MS_PER_DAY);
  return { state: after.state, kinds: after.events.map((e) => e.kind) };
}

describe('Successor States (0082 56e)', () => {
  it('form when a Crisis ends the game, public and in the history', () => {
    const { state, kinds } = fallen();
    expect(favorTier(peopleFavor(state, 'a', T0 + 5 * MS_PER_DAY) as number)).toBe('hated');
    expect(kinds).toContain(SUCCESSOR_STATE_FORMED_EVENT);
    const end = commanderEnd(state, 'a');
    expect(end?.fate).toBe('fallen');
    const successor = state.civilizations[end?.civilizationId as string];
    expect(successor).toMatchObject({ kind: 'successor-state', fromCommanderId: 'a' });
    expect(state.history.map((h) => h.kind)).toEqual(['fall']);
    // Public: another Commander sees it, and its name comes inline.
    const other = CIVILIZATIONS_PART.build(state, 'b', T0 + 5 * MS_PER_DAY);
    expect(other.civilizations.map((c) => c.kind)).toEqual(['successor-state']);
    expect(npcCivilizationNameTexts(state, 'b', T0)).toHaveLength(1);
    expect(CIVILIZATIONS_PART.build(state, 'a', T0).ended).toEqual(end);
  });

  it('end the fallen Commander’s commands, and no one else’s', () => {
    const { state } = fallen();
    const at = T0 + 5 * MS_PER_DAY;
    const refused = send(world, state, { type: 'grant-amnesty' }, at, 'a');
    expect(refused.ok ? null : refused.rejection).toMatchObject({ code: 'NOT_ALLOWED' });
    expect(refused.ok ? '' : refused.rejection.message).toContain('Your rule is over');
    const other = send(world, state, { type: 'grant-amnesty' }, at, 'b');
    expect(other.ok ? null : other.rejection.message).not.toContain('Your rule is over');
  });

  it('form once: a second fall changes nothing', () => {
    const once = formSuccessorState(two(), 'a', T0);
    const twice = formSuccessorState(once.state, 'a', T0 + 1);
    expect(twice.state).toBe(once.state);
    expect(twice.events).toEqual([]);
  });

  it('leave the other Commanders’ favor and starts untouched', () => {
    const before = two();
    const { state } = fallen();
    expect(favorWith(state, 'b', 'crew', T0)).toBe(favorWith(before, 'b', 'crew', T0));
  });
});

describe('their text (0035)', () => {
  it('names each civilization and writes the history from seeded facts', () => {
    const { state } = fallen();
    const end = commanderEnd(state, 'a');
    const request = npcCivilizationNameTexts(state, 'a', T0)[0] as TextRequest;
    const name = renderTemplate(
      request.type,
      request.facts,
      textSeed(state.seed, request.slot),
      state.templateVersion,
      TEMPLATES,
    );
    expect(name).toMatch(/^The \w+ \w+$/);
    const entry = state.history[0] as HistoryEntry;
    const facts = galaxyHistoryEntryFacts(state, entry.id, 'Iris Kess');
    expect(facts).toMatchObject({ commanderName: 'Iris Kess', kind: { fall: true } });
    expect(galaxyHistoryEntryFacts(state, 'history-0', 'Iris Kess')).toBeUndefined();
    expect(end?.civilizationId).toBe(entry.civilizationId);
  });
});
