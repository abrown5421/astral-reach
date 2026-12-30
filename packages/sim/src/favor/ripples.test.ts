// Ripples and opinions (AR-0120; 0099 F3, F5, 0034): one hop, to holders the Commander has met,
// friends up and enemies down; through a Commander at half strength; only the actor's favor moves.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import {
  addFavorHolder,
  changeFavorWithRipples,
  commanderStandingPreview,
  enclaveOpinionSource,
  FAVOR_OPINIONS,
  favorOf,
  favorWith,
  opinionOf,
  percentOpinion,
  rippleThroughCommander,
  withOpinionSources,
  type FavorChangeOptions,
} from './index.js';

const options: FavorChangeOptions = { source: 'deliberate', reason: 'test-change', now: T0 };
const value = (state: GalaxyState, id: string, commander = 'a') =>
  favorWith(state, commander, id, T0) as number;

/** Seeded opinions for the stand-in Enclaves: 1 likes 2 (80) and hates A.R.I. (10). */
const SEEDED = enclaveOpinionSource({
  enclaveOf: (of, about) => (of === 'enclave-1' && about === 'enclave-2' ? 80 : null),
  ariOf: (id) => (id === 'enclave-1' ? 10 : null),
});
const OPINIONS = withOpinionSources(FAVOR_OPINIONS, [SEEDED]);

/** Commander a has met Enclaves 1 and 2 (not 3). */
function withEnclaves(state = departmentsGalaxy()): GalaxyState {
  let next = addFavorHolder(state, 'a', 'enclave-1', 'enclave', 50, T0);
  next = addFavorHolder(next, 'a', 'enclave-2', 'enclave', 50, T0);
  return next;
}

describe('opinions (AR-0120)', () => {
  it('makes rival internal factions pull against each other, and reads the seeded ones', () => {
    const state = withEnclaves();
    expect(opinionOf(FAVOR_OPINIONS, state, 'a', 'crew', 'ari-loyalists', T0)).toBe(-0.5);
    expect(opinionOf(FAVOR_OPINIONS, state, 'a', 'ari-loyalists', 'crew', T0)).toBe(-0.5);
    expect(opinionOf(FAVOR_OPINIONS, state, 'a', 'guard', 'exchange', T0)).toBe(-0.5);
    expect(opinionOf(FAVOR_OPINIONS, state, 'a', 'crew', 'ari', T0)).toBe(0);
    expect(opinionOf(OPINIONS, state, 'a', 'enclave-1', 'enclave-2', T0)).toBeCloseTo(0.6);
    expect(opinionOf(OPINIONS, state, 'a', 'enclave-1', 'ari', T0)).toBeCloseTo(-0.8);
    expect(opinionOf(OPINIONS, state, 'a', 'enclave-2', 'enclave-1', T0)).toBe(0);
    expect([0, 50, 100].map(percentOpinion)).toEqual([-1, 0, 1]);
    expect(tuning.favor.rivalOpinion.source).toEqual({ question: 'Q120' });
  });
});

describe('ripples (0099 F3)', () => {
  it('lowers a rival and logs the ripple with its cause', () => {
    const done = changeFavorWithRipples(
      departmentsGalaxy(),
      'a',
      [{ holderId: 'crew', delta: 10 }],
      options,
    );
    expect(value(done.state, 'crew')).toBe(70);
    // 10 × 25% × −0.5.
    expect(value(done.state, 'ari-loyalists')).toBeCloseTo(58.75, 9);
    expect(value(done.state, 'ari')).toBe(75);
    expect(favorOf(done.state, 'a').log).toEqual([
      expect.objectContaining({ holderId: 'crew', requested: 10, applied: 10 }),
      expect.objectContaining({ holderId: 'ari-loyalists', requested: -1.25, via: 'crew' }),
    ]);
  });

  it('raises friends and lowers enemies, for Enclaves too', () => {
    const state = withEnclaves();
    const friend = changeFavorWithRipples(
      state,
      'a',
      [{ holderId: 'enclave-2', delta: 20 }],
      options,
      OPINIONS,
    );
    expect(value(friend.state, 'enclave-1')).toBeCloseTo(53, 9);
    const enemy = changeFavorWithRipples(
      state,
      'a',
      [{ holderId: 'ari', delta: 10 }],
      options,
      OPINIONS,
    );
    expect(value(enemy.state, 'enclave-1')).toBeCloseTo(48, 9);
    // Harming the rival's rival helps: the Loyalists lose 8, the Crew gain 1.
    const harm = changeFavorWithRipples(
      state,
      'a',
      [{ holderId: 'ari-loyalists', delta: -8 }],
      options,
    );
    expect(value(harm.state, 'crew')).toBeCloseTo(61, 9);
  });

  it('goes one hop only', () => {
    // The Crew's ripple to the Loyalists doesn't ripple back to the Crew.
    const done = changeFavorWithRipples(
      departmentsGalaxy(),
      'a',
      [{ holderId: 'crew', delta: 10 }],
      options,
    );
    expect(favorOf(done.state, 'a').log).toHaveLength(2);
    expect(value(done.state, 'crew')).toBe(70);
  });

  it('reaches only holders the Commander has met', () => {
    // Enclave 3 would care about Enclave 2, but Commander a hasn't met it.
    const seeded = enclaveOpinionSource({ enclaveOf: () => 100, ariOf: () => null });
    const done = changeFavorWithRipples(
      withEnclaves(),
      'a',
      [{ holderId: 'enclave-2', delta: 20 }],
      options,
      withOpinionSources(FAVOR_OPINIONS, [seeded]),
    );
    expect(Object.keys(favorOf(done.state, 'a').holders)).not.toContain('enclave-3');
    expect(value(done.state, 'enclave-1')).toBeCloseTo(55, 9);
  });

  it('keeps the source of the change that caused it, and falls under the same caps', () => {
    const ambient = changeFavorWithRipples(
      departmentsGalaxy(),
      'a',
      [{ holderId: 'crew', delta: 10 }],
      {
        ...options,
        source: 'ambient',
      },
    );
    expect(favorOf(ambient.state, 'a').log.map((e) => e.source)).toEqual(['ambient', 'ambient']);
    // The Loyalists at 43 (bottom of Neutral) lose 40 directly and 0 more from the Crew's ripple:
    // one event, one cap.
    const state = changeFavorWithRipples(
      departmentsGalaxy(),
      'a',
      [{ holderId: 'ari-loyalists', delta: -17 }],
      options,
    ).state;
    const both = changeFavorWithRipples(
      state,
      'a',
      [
        { holderId: 'ari-loyalists', delta: -40 },
        { holderId: 'crew', delta: 20 },
      ],
      options,
    );
    expect(value(both.state, 'ari-loyalists')).toBeCloseTo(28.57, 9);
  });
});

describe('ripples through a Commander (0034)', () => {
  /** a and b both know Enclaves 1 and 2; b is Loved by 1 and Hated by 2; a alone knows 3. */
  function twoCommanders(): GalaxyState {
    let state = withEnclaves(departmentsGalaxy('through', ['a', 'b']));
    state = addFavorHolder(state, 'a', 'enclave-3', 'enclave', 50, T0);
    state = addFavorHolder(state, 'b', 'enclave-1', 'enclave', 90, T0);
    state = addFavorHolder(state, 'b', 'enclave-2', 'enclave', 10, T0);
    return state;
  }

  it('moves the actor’s favor with Enclaves by 12.5% of their opinion of the other Commander', () => {
    const state = twoCommanders();
    const help = rippleThroughCommander(state, 'a', 'b', 20, options);
    // 20 × 12.5% × (+0.8) and × (−0.8); Enclave 3 doesn't know b.
    expect(value(help.state, 'enclave-1')).toBeCloseTo(52, 9);
    expect(value(help.state, 'enclave-2')).toBeCloseTo(48, 9);
    expect(value(help.state, 'enclave-3')).toBe(50);
    const harm = rippleThroughCommander(state, 'a', 'b', -20, options);
    expect(value(harm.state, 'enclave-1')).toBeCloseTo(48, 9);
    expect(value(harm.state, 'enclave-2')).toBeCloseTo(52, 9);
    expect(tuning.favor.commanderRippleShare.value).toBe(tuning.favor.rippleShare.value / 2);
  });

  it('never shifts the other Commander’s favor', () => {
    const state = twoCommanders();
    const help = rippleThroughCommander(state, 'a', 'b', 20, options);
    expect(favorOf(help.state, 'b')).toEqual(favorOf(state, 'b'));
  });

  it('shows how known Enclaves regard the other Commander, by tier only', () => {
    expect(commanderStandingPreview(twoCommanders(), 'a', 'b', T0)).toEqual([
      { holderId: 'enclave-1', tier: 'loved' },
      { holderId: 'enclave-2', tier: 'hated' },
    ]);
    expect(() => rippleThroughCommander(twoCommanders(), 'a', 'a', 5, options)).toThrow();
  });
});
