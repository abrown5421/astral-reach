// Favor core (AR-0118): tiers exactly as 0029, starting favor, the one change API with its source,
// reason and log, the one-tier caps for internal factions and the combined total, tier events, and
// the view part that shows a Commander only their own favor.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { viewFor } from '../views/index.js';
import {
  addFavorHolder,
  applyFavorChanges,
  changeFavor,
  COMBINED_FAVOR_TIER_CHANGED_EVENT,
  combinedFavor,
  FAVOR_LOG_LENGTH,
  FAVOR_TIER_CHANGED_EVENT,
  FAVOR_TIER_FLOORS,
  FAVOR_TIERS,
  FavorHolderIdSchema,
  favorOf,
  favorTier,
  favorWith,
  influenceWeights,
  peopleFavor,
  startingFavor,
  tuning,
  type FavorChangeOptions,
  type FavorPart,
  type FavorTier,
} from '../index.js';

// At the start, so these tests see no fading (AR-0119 tests fading).
const AT = T0;
const deliberate: FavorChangeOptions = { source: 'deliberate', reason: 'test-change', now: AT };

/** Commander a's favor with each holder, set to these values. */
function withValues(values: Record<string, number>, state = departmentsGalaxy()): GalaxyState {
  const favor = favorOf(state, 'a');
  const holders = { ...favor.holders };
  for (const [id, value] of Object.entries(values)) {
    holders[id] = { ...(holders[id] ?? { kind: 'internal-faction', setAt: T0 }), value };
  }
  return { ...state, favor: { ...state.favor, a: { ...favor, holders } } };
}

const value = (state: GalaxyState, id: string) => favorWith(state, 'a', id, AT) as number;

describe('favor tiers (0029)', () => {
  it('include the lower bound and exclude the upper, with Loved including 100', () => {
    const cases: [number, FavorTier][] = [
      [0, 'hated'],
      [14.28, 'hated'],
      [14.29, 'hostile'],
      [28.56, 'hostile'],
      [28.57, 'unfriendly'],
      [42.85, 'unfriendly'],
      [42.86, 'neutral'],
      [57.13, 'neutral'],
      [57.14, 'friendly'],
      [71.42, 'friendly'],
      [71.43, 'allied'],
      [85.7, 'allied'],
      [85.71, 'loved'],
      [100, 'loved'],
    ];
    for (const [v, tier] of cases) expect(favorTier(v), String(v)).toBe(tier);
    expect(FAVOR_TIERS.map((t) => FAVOR_TIER_FLOORS[t])).toEqual([
      0, 14.29, 28.57, 42.86, 57.14, 71.43, 85.71,
    ]);
  });
});

describe('starting favor (0099 F5)', () => {
  it('gives a new Commander A.R.I. at 75 and the Crew and the A.R.I. Loyalists at 60', () => {
    const state = departmentsGalaxy();
    expect(favorOf(state, 'a')).toEqual(startingFavor(T0));
    expect(favorOf(state, 'a').holders).toEqual({
      crew: { kind: 'internal-faction', value: 60, setAt: T0 },
      'ari-loyalists': { kind: 'internal-faction', value: 60, setAt: T0 },
      ari: { kind: 'ari', value: 75, setAt: T0 },
    });
    expect(peopleFavor(state, 'a', T0)).toBe(60);
    expect(tuning.favor.startingFavor.source).toEqual({ settled: '0099' });
    expect(tuning.favor.roleClout.source).toEqual({ settled: '0099' });
  });
});

describe('changing favor (AR-0118)', () => {
  it('records every change with its source and reason in the log', () => {
    const state = departmentsGalaxy();
    const up = changeFavor(state, 'a', 'crew', 5, deliberate);
    const down = changeFavor(up.state, 'a', 'ari', -10, {
      source: 'ambient',
      reason: 'test-drift',
      now: AT,
    });
    expect(favorOf(down.state, 'a').log).toEqual([
      {
        at: AT,
        holderId: 'crew',
        source: 'deliberate',
        reason: 'test-change',
        requested: 5,
        applied: 5,
        value: 65,
      },
      {
        at: AT,
        holderId: 'ari',
        source: 'ambient',
        reason: 'test-drift',
        requested: -10,
        applied: -10,
        value: 65,
      },
    ]);
    expect(favorOf(down.state, 'a').holders['crew']).toEqual({
      kind: 'internal-faction',
      value: 65,
      setAt: AT,
    });
  });

  it('keeps only the latest changes in the log', () => {
    let state = departmentsGalaxy();
    for (let i = 0; i < FAVOR_LOG_LENGTH + 5; i++) {
      state = changeFavor(state, 'a', 'ari', i % 2 === 0 ? 1 : -1, {
        ...deliberate,
        now: AT + i,
      }).state;
    }
    const { log } = favorOf(state, 'a');
    expect(log).toHaveLength(FAVOR_LOG_LENGTH);
    expect(log[0]?.at).toBe(AT + 5);
    expect(log.at(-1)?.at).toBe(AT + FAVOR_LOG_LENGTH + 4);
  });

  it('stays within 0 to 100', () => {
    const state = withValues({ ari: 95 });
    expect(value(changeFavor(state, 'a', 'ari', 20, deliberate).state, 'ari')).toBe(100);
    const low = withValues({ ari: 5 });
    expect(value(changeFavor(low, 'a', 'ari', -20, deliberate).state, 'ari')).toBe(0);
  });

  it('adds up several changes to one holder in one event', () => {
    const changed = applyFavorChanges(
      departmentsGalaxy(),
      'a',
      [
        { holderId: 'ari', delta: -3 },
        { holderId: 'ari', delta: -2 },
      ],
      deliberate,
    );
    expect(value(changed.state, 'ari')).toBe(70);
    expect(favorOf(changed.state, 'a').log).toHaveLength(1);
  });

  it('refuses a holder the Commander has no favor with, and never names a Commander', () => {
    expect(() => changeFavor(departmentsGalaxy(), 'a', 'enclave-1', 5, deliberate)).toThrow(
      /no favor with/,
    );
    expect(FavorHolderIdSchema.safeParse('commander-b').success).toBe(false);
    expect(FavorHolderIdSchema.safeParse('enclave-7').success).toBe(true);
  });

  it('adds a new holder once', () => {
    const state = addFavorHolder(departmentsGalaxy(), 'a', 'enclave-7', 'enclave', 50, AT);
    expect(favorOf(state, 'a').holders['enclave-7']).toEqual({
      kind: 'enclave',
      value: 50,
      setAt: AT,
    });
    expect(addFavorHolder(state, 'a', 'enclave-7', 'enclave', 10, AT + 1)).toBe(state);
  });
});

describe('the one-tier cap (0099 F5, 0062 92g)', () => {
  it('drops an internal faction at most one tier, to the bottom of the next tier down', () => {
    const changed = changeFavor(withValues({ crew: 65 }), 'a', 'crew', -50, deliberate);
    expect(value(changed.state, 'crew')).toBe(FAVOR_TIER_FLOORS.neutral);
    expect(favorOf(changed.state, 'a').log.at(-1)).toMatchObject({ requested: -50 });
    expect(favorOf(changed.state, 'a').log.at(-1)?.applied).toBeCloseTo(42.86 - 65);
    // From Hated, the next tier down is 0.
    const hated = changeFavor(withValues({ crew: 10 }), 'a', 'crew', -50, deliberate);
    expect(value(hated.state, 'crew')).toBe(0);
  });

  it('caps every faction in one event, a purge-like drop included', () => {
    const changed = applyFavorChanges(
      withValues({ crew: 90, 'ari-loyalists': 50 }),
      'a',
      [
        { holderId: 'crew', delta: -100 },
        { holderId: 'ari-loyalists', delta: -100 },
      ],
      deliberate,
    );
    expect(favorTier(value(changed.state, 'crew'))).toBe('allied');
    expect(favorTier(value(changed.state, 'ari-loyalists'))).toBe('unfriendly');
  });

  it('does not cap A.R.I., Enclaves or gains', () => {
    const state = addFavorHolder(departmentsGalaxy(), 'a', 'enclave-7', 'enclave', 50, AT);
    expect(value(changeFavor(state, 'a', 'ari', -60, deliberate).state, 'ari')).toBe(15);
    expect(value(changeFavor(state, 'a', 'enclave-7', -45, deliberate).state, 'enclave-7')).toBe(5);
    expect(value(changeFavor(state, 'a', 'crew', 35, deliberate).state, 'crew')).toBe(95);
  });

  it('scales the factions’ losses so the combined total drops at most one tier', () => {
    // Crew (clout 20) at 72 (Allied) and the Loyalists (clout 10) at 29 (Unfriendly): combined 57.67,
    // Friendly. Each faction alone may drop one tier, but together that would take the combined
    // total to 42.857, two tiers down. The losses shrink until it stops at the bottom of Neutral.
    const state = withValues({ crew: 72, 'ari-loyalists': 29 });
    expect(favorTier(peopleFavor(state, 'a', AT) as number)).toBe('friendly');
    const changed = applyFavorChanges(
      state,
      'a',
      [
        { holderId: 'crew', delta: -40 },
        { holderId: 'ari-loyalists', delta: -40 },
      ],
      deliberate,
    );
    const combined = peopleFavor(changed.state, 'a', AT) as number;
    expect(favorTier(combined)).toBe('neutral');
    expect(combined).toBeCloseTo(FAVOR_TIER_FLOORS.neutral, 6);
    // Each faction still within its own cap, and both lost the same share of their capped loss.
    const crew = value(changed.state, 'crew');
    const loyalists = value(changed.state, 'ari-loyalists');
    expect(crew).toBeGreaterThan(FAVOR_TIER_FLOORS.friendly);
    expect(loyalists).toBeGreaterThan(FAVOR_TIER_FLOORS.hostile);
    expect((72 - crew) / (72 - 57.14)).toBeCloseTo((29 - loyalists) / (29 - 14.29), 6);
  });

  it('weighs the combined total by influence (clout until population shares arrive)', () => {
    const state = withValues({ crew: 90, 'ari-loyalists': 30 });
    const weights = influenceWeights(favorOf(state, 'a').holders);
    expect(weights).toEqual({ crew: 2 / 3, 'ari-loyalists': 1 / 3 });
    expect(peopleFavor(state, 'a', AT)).toBeCloseTo(70);
    expect(combinedFavor({}, () => 50)).toBeNull();
  });
});

describe('tier-change events', () => {
  it('reports a holder moving down or up a tier, and the combined total', () => {
    // The Crew from 60 to 50: Friendly to Neutral, and the combined total, (2 × 50 + 60) / 3 = 53.3,
    // from Friendly to Neutral too.
    const down = changeFavor(departmentsGalaxy(), 'a', 'crew', -10, deliberate);
    expect(down.events).toEqual([
      {
        kind: FAVOR_TIER_CHANGED_EVENT,
        commanderId: 'a',
        data: { holderId: 'crew', holderKind: 'internal-faction', from: 'friendly', to: 'neutral' },
      },
      {
        kind: COMBINED_FAVOR_TIER_CHANGED_EVENT,
        commanderId: 'a',
        data: { from: 'friendly', to: 'neutral' },
      },
    ]);
    // The Loyalists follow; the combined total stays Neutral.
    const both = changeFavor(down.state, 'a', 'ari-loyalists', -10, deliberate);
    expect(both.events.map((e) => e.kind)).toEqual([FAVOR_TIER_CHANGED_EVENT]);
    // A move within a tier reports nothing.
    expect(changeFavor(departmentsGalaxy(), 'a', 'ari', 1, deliberate).events).toEqual([]);
    const loved = changeFavor(departmentsGalaxy(), 'a', 'ari', 11, deliberate);
    expect(loved.events.map((e) => e.data)).toEqual([
      { holderId: 'ari', holderKind: 'ari', from: 'allied', to: 'loved' },
    ]);
  });
});

describe('the favor view part', () => {
  it('shows each holder’s value and tier, the combined favor and the log, to that Commander only', () => {
    const rules = gameRules({ dev: false });
    let state = departmentsGalaxy('favor-view', ['a', 'b']);
    state = changeFavor(state, 'a', 'crew', -10, deliberate).state;
    const view = viewFor(state, 'a', AT, rules.views);
    if (!view.ok) throw new Error(view.error.message);
    const part = view.view.parts.favor as FavorPart;
    expect(part.combined?.tier).toBe('neutral');
    expect(part.combined?.value).toBeCloseTo((2 * 50 + 60) / 3);
    expect({ ...part, combined: null }).toEqual({
      holders: [
        {
          holderId: 'crew',
          kind: 'internal-faction',
          value: 50,
          tier: 'neutral',
          influence: (2 / 3) * 100,
          setAt: AT,
          restPoint: 50,
          trend: 'steady',
          trouble: null,
        },
        {
          holderId: 'ari-loyalists',
          kind: 'internal-faction',
          value: 60,
          tier: 'friendly',
          influence: (1 / 3) * 100,
          setAt: T0,
          restPoint: 50,
          trend: 'falling',
          trouble: null,
        },
        {
          holderId: 'ari',
          kind: 'ari',
          value: 75,
          tier: 'allied',
          influence: null,
          setAt: T0,
          restPoint: 60,
          trend: 'falling',
          trouble: null,
        },
      ],
      combined: null,
      log: favorOf(state, 'a').log,
      underground: null,
      purgedAt: null,
      collapse: null,
      recovery: [],
    });
    const other = viewFor(state, 'b', AT, rules.views);
    if (!other.ok) throw new Error(other.error.message);
    expect(other.view.parts.favor).toMatchObject({ log: [], combined: { value: 60 } });
  });
});
