// Collapse stages (AR-0126; 0082 56a, 56b): the stages follow combined favor; a Crisis at Hated
// ends the game only after the Final Warning has been seen and a full real day has passed, over
// any gap; climbing back to Hostile (by action or by fading) closes it.

import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { recordVisit } from '../commanders/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import {
  applyFavorChanges,
  CIVILIZATION_FALLEN_EVENT,
  COLLAPSE_CRISIS_CLOSED_EVENT,
  COLLAPSE_CRISIS_EXTENDED_EVENT,
  COLLAPSE_CRISIS_TIMER,
  COLLAPSE_STAGE_EVENT,
  collapseOf,
  FINAL_WARNING_EVENT,
  favorOf,
  hasFallen,
  peopleFavor,
  RECOVERY_ACTIONS,
  unrestModifier,
} from './index.js';
import { favorTier } from './tiers.js';

const rules = gameRules({ dev: false });

/** Every internal faction changed by `delta`, deliberately. */
function shift(state: GalaxyState, delta: number, now: number) {
  const changes = Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([holderId]) => ({ holderId, delta }));
  return applyFavorChanges(state, 'a', changes, { source: 'deliberate', reason: 'test', now });
}

/** A stand-in for a Commander's own harsh choices: every 60 game days, −20 with every faction. */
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

/** Commander a's people driven to Hated at T0 (one tier per event), and the events on the way. */
function hated(drain = false) {
  let state = departmentsGalaxy('collapse');
  const events = [];
  for (let i = 0; i < 4; i += 1) {
    const changed = shift(state, -100, T0);
    state = changed.state;
    events.push(...changed.events);
  }
  if (drain) {
    const scheduled = scheduleTimer(
      state,
      { kind: DRAIN, duration: gameDays(60), payload: null, owner: 'a' },
      T0,
      drainKinds,
    );
    if (!scheduled.ok) throw new Error(scheduled.error.message);
    state = scheduled.state;
  }
  return { state, events };
}

const crisisTimers = (state: GalaxyState) =>
  state.timers.filter((t) => t.kind === COLLAPSE_CRISIS_TIMER);

describe('collapse stages (0082 56a)', () => {
  it('follow combined favor, with a warning and the recovery actions at each stage', () => {
    const { state, events } = hated();
    const stages = events
      .filter((e) => e.kind === COLLAPSE_STAGE_EVENT)
      .map((e) => e.data as Record<string, unknown>);
    expect(stages.map((d) => [d['from'], d['to']])).toEqual([
      [null, 'unrest'],
      ['unrest', 'rebellion'],
      ['rebellion', 'crisis'],
    ]);
    for (const d of stages) expect(d['recoveryActions']).toEqual([...RECOVERY_ACTIONS]);
    expect(favorTier(peopleFavor(state, 'a', T0) as number)).toBe('hated');

    const crisis = collapseOf(state, 'a')?.crisis;
    expect(collapseOf(state, 'a')?.stage).toBe('crisis');
    expect(crisis).toEqual({
      openedAt: T0,
      endsAt: T0 + 3 * MS_PER_DAY,
      finalWarningAt: T0 + 2 * MS_PER_DAY,
    });
    expect(crisisTimers(state)).toHaveLength(1);
  });

  it('cuts output from Unrest down, and not above it', () => {
    const penalty = tuning.favor.unrestOutputPenalty.value;
    expect(unrestModifier(null)).toBe(1);
    expect(unrestModifier(50)).toBe(1);
    expect(unrestModifier(40)).toBe(1 - penalty);
    expect(unrestModifier(5)).toBe(1 - penalty);
    expect(tuning.favor.collapseCrisisLength.source).toEqual({ question: 'Q108' });
  });

  it('closes the Crisis when the people climb back to Hostile', () => {
    const { state } = hated(true);
    const at = T0 + MS_PER_DAY;
    const before = advance(world, state, at).state;
    // Every faction up by the same amount moves combined favor by it: to 20, mid-Hostile.
    const back = shift(before, 20 - (peopleFavor(before, 'a', at) as number), at);
    expect(favorTier(peopleFavor(back.state, 'a', at) as number)).toBe('hostile');
    expect(back.events.map((e) => e.kind)).toContain(COLLAPSE_CRISIS_CLOSED_EVENT);
    expect(collapseOf(back.state, 'a')).toMatchObject({ stage: 'rebellion', since: at });
    expect(collapseOf(back.state, 'a')?.crisis).toBeUndefined();
    expect(crisisTimers(back.state)).toHaveLength(0);
  });

  it('closes the Crisis when fading lifts the people out of Hated', () => {
    const { state } = hated();
    const later = advance(world, state, T0 + 7 * MS_PER_DAY);
    const kinds = later.events.map((e) => e.kind);
    expect(kinds).toContain(FINAL_WARNING_EVENT);
    expect(kinds).toContain(COLLAPSE_CRISIS_CLOSED_EVENT);
    expect(hasFallen(later.state, 'a')).toBe(false);
    expect(collapseOf(later.state, 'a')?.stage).toBe('rebellion');
  });
});

describe('game over (0082 56a, 56b)', () => {
  it('never comes while the Final Warning is unseen, over days and weeks', () => {
    const { state } = hated(true);
    for (const days of [3, 7, 21]) {
      const away = advance(world, state, T0 + days * MS_PER_DAY);
      expect(hasFallen(away.state, 'a')).toBe(false);
      expect(favorTier(peopleFavor(away.state, 'a', T0 + days * MS_PER_DAY) as number)).toBe(
        'hated',
      );
      const kinds = away.events.map((e) => e.kind);
      expect(kinds.filter((k) => k === FINAL_WARNING_EVENT)).toHaveLength(1);
      expect(kinds.filter((k) => k === COLLAPSE_CRISIS_EXTENDED_EVENT).length).toBe(days - 2);
    }
  });

  it('comes a full real day after the warning is seen, and not before', () => {
    const seen = T0 + 21 * MS_PER_DAY;
    let state = advance(world, hated(true).state, seen).state;
    state = recordVisit(state, 'a', seen);
    const early = advance(world, state, seen + 23 * MS_PER_HOUR);
    expect(hasFallen(early.state, 'a')).toBe(false);
    const late = advance(world, state, seen + 49 * MS_PER_HOUR);
    expect(hasFallen(late.state, 'a')).toBe(true);
    expect(late.events.map((e) => e.kind)).toContain(CIVILIZATION_FALLEN_EVENT);
    const collapse = collapseOf(late.state, 'a');
    expect(collapse?.crisis?.warningSeenAt).toBe(seen);
    expect(collapse?.fallenAt).toBeGreaterThanOrEqual(seen + MS_PER_DAY);
  });

  it('for a Commander who is there throughout, comes at least a day after they saw it', () => {
    let state = hated(true).state;
    let fallenAt: number | undefined;
    let firstSeen: number | undefined;
    const warningAt = collapseOf(state, 'a')?.crisis?.finalWarningAt as number;
    for (let t = T0 + MS_PER_HOUR; t <= T0 + 6 * MS_PER_DAY; t += MS_PER_HOUR) {
      state = advance(world, state, t).state;
      fallenAt = collapseOf(state, 'a')?.fallenAt;
      if (fallenAt !== undefined) break;
      state = recordVisit(state, 'a', t);
      if (firstSeen === undefined && t >= warningAt) firstSeen = t;
    }
    expect(fallenAt).toBeDefined();
    expect(fallenAt as number).toBeGreaterThanOrEqual((firstSeen as number) + MS_PER_DAY);
    // A fallen civilization stays fallen: later changes don't reopen or close anything.
    const after = shift(state, 100, (fallenAt as number) + MS_PER_HOUR);
    expect(after.events.map((e) => e.kind)).not.toContain(COLLAPSE_STAGE_EVENT);
    expect(hasFallen(after.state, 'a')).toBe(true);
  });

  it('is the same however catch-up is sliced', () => {
    let start = hated(true).state;
    start = recordVisit(
      advance(world, start, T0 + 2.5 * MS_PER_DAY).state,
      'a',
      T0 + 2.5 * MS_PER_DAY,
    );
    const at = T0 + 6 * MS_PER_DAY;
    const once = advance(world, start, at);
    let sliced = start;
    for (let t = T0 + 2.5 * MS_PER_DAY + 6 * MS_PER_HOUR; t <= at; t += 6 * MS_PER_HOUR) {
      sliced = advance(world, sliced, t).state;
    }
    expect(sliced.favor).toEqual(once.state.favor);
    expect(hasFallen(once.state, 'a')).toBe(true);
  });
});
