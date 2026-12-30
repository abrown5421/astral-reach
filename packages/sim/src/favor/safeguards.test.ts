// Favor's safeguards under stacked worst cases (AR-0131; 0061, 0062, 0079 63g, 0082, 0099). Favor is
// the one way to lose, so each guarantee is checked against the worst inputs we can build:
//
// - one event never drops a faction, or the combined total, by more than a tier, a purge included;
// - a week away under starvation, outbreaks and neglect (ambient losses) never reaches Rebellion;
// - collapse never comes without the Final Warning seen and a full real day after, over many
//   seeded visit patterns;
// - in the worst states, a recovery action is always affordable and alone lifts the people out of
//   Hated;
// - fading and ripples give the same result in one advance or many (the catch-up harness, AR-0011).

import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { recordVisit } from '../commanders/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { createRng } from '../rng/index.js';
import { gameRules } from '../rules/index.js';
import { rootSeed } from '../seed/index.js';
import { compareCatchUp, type CatchUpScript } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import {
  addFavorHolder,
  applyFavorChanges,
  changeFavorWithRipples,
  collapseOf,
  commitAtrocity,
  emergeFaction,
  FINAL_WARNING_EVENT,
  favorOf,
  favorTierIndex,
  favorWith,
  goUnderground,
  hasFallen,
  peopleFavor,
  recoveryOptions,
  type FactionTrigger,
} from './index.js';
import { favorTier } from './tiers.js';

const rules = gameRules({ dev: false });

const TRIGGERS: readonly FactionTrigger[] = [
  'first-wave-woken',
  'first-research-structure',
  'first-industrial-jobs',
  'first-defense-force',
  'first-trade',
  'first-death-care-structure',
  'first-outside-holding',
];

/** Commander a with every faction, an Enclave, and every holder set to `value` (in steps). */
function everyone(name: string, value = 50): GalaxyState {
  let state = departmentsGalaxy(name);
  for (const trigger of TRIGGERS) state = emergeFaction(state, 'a', trigger, T0).state;
  state = emergeFaction(state, 'a', 'conquest', T0).state;
  state = addFavorHolder(state, 'a', 'enclave-1', 'enclave', 50, T0);
  return settle(state, value);
}

const factionIds = (state: GalaxyState) =>
  Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([id]) => id);

/** Moves every faction to about `value`, one tier per step, deliberately. */
function settle(state: GalaxyState, value: number): GalaxyState {
  let next = state;
  for (let i = 0; i < 8; i += 1) {
    const changes = factionIds(next).map((holderId) => ({
      holderId,
      delta: value - (favorWith(next, 'a', holderId, T0) as number),
    }));
    next = applyFavorChanges(next, 'a', changes, {
      source: 'deliberate',
      reason: 'test',
      now: T0,
    }).state;
  }
  return next;
}

const tierOf = (value: number) => favorTierIndex(favorTier(value));
const values = (state: GalaxyState, at = T0) =>
  Object.fromEntries(
    Object.keys(favorOf(state, 'a').holders).map((id) => [id, favorWith(state, 'a', id, at)]),
  );

/**
 * No internal faction and not the combined total dropped more than one tier between two states
 * (0062 covers your own people; A.R.I. and Enclaves answer an Atrocity in full).
 */
function expectOneTierAtMost(before: GalaxyState, after: GalaxyState, at = T0) {
  const was = values(before, at);
  const now = values(after, at);
  for (const id of factionIds(before)) {
    const prior = was[id];
    const later = now[id];
    if (prior == null || later == null) continue; // a purged faction is gone
    expect(tierOf(prior) - tierOf(later), id).toBeLessThanOrEqual(1);
  }
  const combinedBefore = peopleFavor(before, 'a', at) as number;
  const combinedAfter = peopleFavor(after, 'a', at) as number;
  expect(tierOf(combinedBefore) - tierOf(combinedAfter), 'combined').toBeLessThanOrEqual(1);
}

describe('one tier at most per event (0062, 0079 63g)', () => {
  it('reads a combined total a rounding hair below a floor as that tier', () => {
    // Factions held at a floor by the cap can average to a hair below it with float weights.
    expect(favorTier(14.29 - 1e-12)).toBe('hostile');
    expect(favorTier(14.28)).toBe('hated');
  });

  // Starting points at the top and bottom of every tier.
  const STARTS = [100, 85.8, 85.7, 71.5, 71.4, 57.2, 57.1, 42.9, 42.8, 28.6, 28.5, 14.3];

  it('holds for the largest loss with every holder at once, from every tier', () => {
    for (const start of STARTS) {
      const before = everyone('one-tier', start);
      const changes = Object.keys(favorOf(before, 'a').holders).map((holderId) => ({
        holderId,
        delta: -100,
      }));
      const after = applyFavorChanges(before, 'a', changes, {
        source: 'deliberate',
        reason: 'test',
        now: T0,
      }).state;
      expectOneTierAtMost(before, after);
    }
  });

  it('holds for every Atrocity, from every tier', () => {
    for (const start of STARTS) {
      const before = everyone('one-tier-atrocity', start);
      for (const kind of ['traced-pathogen', 'species-extermination'] as const) {
        const after = commitAtrocity(
          before,
          'a',
          { kind, victim: 'enclave-1', sectorId: 'sector-0-0' },
          { now: T0 },
        ).state;
        expectOneTierAtMost(before, after);
      }
    }
  });

  it('holds for a purge, the worst choice there is, from every tier', () => {
    const world: DepartmentsWorld = {
      system: rules.tasks,
      commands: rules.commands,
      timerKinds: rules.timerKinds,
    };
    for (const start of STARTS) {
      const before = goUnderground(everyone('one-tier-purge', start), 'a', T0).state;
      const after = must(world, before, { type: 'purge-underground', confirm: true }, T0).state;
      expectOneTierAtMost(before, after);
    }
  });
});

/** Ambient losses while away, as later systems will cause them, each on its own clock. */
const AMBIENT = {
  'test-starvation': { every: gameDays(10), delta: -8 },
  'test-outbreak': { every: gameDays(45), delta: -25 },
  'test-neglect': { every: gameDays(3), delta: -3 },
} as const;
type AmbientKind = keyof typeof AMBIENT;

const ambientKinds = defineTimerKinds(
  Object.fromEntries(
    (Object.keys(AMBIENT) as AmbientKind[]).map((kind) => [
      kind,
      timerKind(z.null(), (state, timer, { now }) => {
        const commanderId = timer.owner as string;
        const changes = Object.entries(favorOf(state, commanderId).holders).map(([holderId]) => ({
          holderId,
          delta: AMBIENT[kind].delta,
        }));
        const changed = applyFavorChanges(state, commanderId, changes, {
          source: 'ambient',
          reason: kind,
          now,
        });
        const next = scheduleTimer(
          changed.state,
          { kind, duration: AMBIENT[kind].every, payload: null, owner: commanderId },
          now,
          ambientKinds,
        );
        if (!next.ok) throw new Error(next.error.message);
        return { state: next.state, events: changed.events };
      }),
    ]),
  ),
);

const ambientWorld: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: defineTimerKinds({ ...rules.timerKinds, ...ambientKinds }),
};

function withAmbientLosses(state: GalaxyState): GalaxyState {
  let next = state;
  for (const kind of Object.keys(AMBIENT) as AmbientKind[]) {
    const scheduled = scheduleTimer(
      next,
      { kind, duration: AMBIENT[kind].every, payload: null, owner: 'a' },
      T0,
      ambientKinds,
    );
    if (!scheduled.ok) throw new Error(scheduled.error.message);
    next = scheduled.state;
  }
  return next;
}

describe('the offline floor under stacked losses (0049, 0099 F5)', () => {
  it('a week away under starvation, outbreaks and neglect never reaches Rebellion', () => {
    for (const start of [80, 50, 40, 36]) {
      const away = withAmbientLosses(recordVisit(everyone('offline', start), 'a', T0));
      // Checked every hour, as a returning Commander might look at any time.
      let state = away;
      for (let t = T0 + MS_PER_HOUR; t <= T0 + 7 * MS_PER_DAY; t += MS_PER_HOUR) {
        state = advance(ambientWorld, state, t).state;
        const stage = collapseOf(state, 'a')?.stage;
        expect(stage === 'rebellion' || stage === 'crisis', `from ${start} at ${t - T0}`).toBe(
          false,
        );
      }
      expect(hasFallen(state, 'a')).toBe(false);
    }
  });

  it('gives the same result however the week is sliced', () => {
    const away = withAmbientLosses(recordVisit(everyone('offline-sliced', 50), 'a', T0));
    const script: CatchUpScript = {
      name: 'offline week',
      start: away,
      commands: ambientWorld.commands,
      timerKinds: ambientWorld.timerKinds,
      script: [],
      target: T0 + 7 * MS_PER_DAY,
    };
    const { differences } = compareCatchUp(script, [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'random', seed: 'offline', minMs: 1, maxMs: MS_PER_DAY },
    ]);
    expect(differences).toEqual([]);
  });
});

/** The Commander's own harsh choices, again and again: every 30 game days, −20 with everyone. */
const HARSH = 'test-harsh-choices';
const harshKinds = defineTimerKinds({
  [HARSH]: timerKind(z.null(), (state, _timer, { now }) => {
    const changes = factionIds(state).map((holderId) => ({ holderId, delta: -20 }));
    const changed = applyFavorChanges(state, 'a', changes, {
      source: 'deliberate',
      reason: 'test',
      now,
    });
    const next = scheduleTimer(
      changed.state,
      { kind: HARSH, duration: gameDays(30), payload: null, owner: 'a' },
      now,
      harshKinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: changed.events };
  }),
});
const harshWorld: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: defineTimerKinds({ ...rules.timerKinds, ...harshKinds }),
};

describe('collapse needs the Final Warning plus a real day (0082 56b)', () => {
  it('across 40 seeded patterns of visits and absences', () => {
    let fell = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(rootSeed(`visits-${seed}`));
      let state = settle(everyone(`collapse-${seed}`), 0);
      const scheduled = scheduleTimer(
        state,
        { kind: HARSH, duration: gameDays(30), payload: null, owner: 'a' },
        T0,
        harshKinds,
      );
      if (!scheduled.ok) throw new Error(scheduled.error.message);
      state = scheduled.state;
      const warningAt = collapseOf(state, 'a')?.crisis?.finalWarningAt as number;
      expect(warningAt).toBeGreaterThan(T0);
      let firstSeen: number | undefined;
      let warned = false;
      // Visits at random gaps from a few minutes to three days, for two weeks.
      for (let t = T0; t < T0 + 14 * MS_PER_DAY;) {
        t += rng.nextInt(5 * 60_000, 3 * MS_PER_DAY);
        const advanced = advance(harshWorld, state, t);
        state = advanced.state;
        if (advanced.events.some((e) => e.kind === FINAL_WARNING_EVENT)) warned = true;
        const fallenAt = collapseOf(state, 'a')?.fallenAt;
        if (fallenAt !== undefined) {
          expect(warned, `seed ${seed}`).toBe(true);
          expect(firstSeen, `seed ${seed}`).toBeDefined();
          expect(fallenAt - (firstSeen as number), `seed ${seed}`).toBeGreaterThanOrEqual(
            MS_PER_DAY,
          );
          fell += 1;
          break;
        }
        state = recordVisit(state, 'a', t);
        if (firstSeen === undefined && t >= warningAt) firstSeen = t;
      }
    }
    // The harsh choices never stop, so some patterns do end in a fall: the check ran.
    expect(fell).toBeGreaterThan(0);
  });
});

describe('a way out of Hated, always (0061, 0082 56c)', () => {
  const world: DepartmentsWorld = {
    system: rules.tasks,
    commands: rules.commands,
    timerKinds: rules.timerKinds,
  };

  /** Each worst state we can build, with a name. */
  function worstStates(): [string, GalaxyState, number][] {
    const zero = settle(everyone('worst-zero'), 0);
    const purged = (() => {
      const under = goUnderground(settle(everyone('worst-purged'), 20), 'a', T0).state;
      const done = must(world, under, { type: 'purge-underground', confirm: true }, T0).state;
      return settle(done, 0);
    })();
    // Amnesty spent and a concession in force for every faction: only abdication is left.
    const spent = (() => {
      let state = settle(everyone('worst-spent'), 10);
      state = must(world, state, { type: 'grant-amnesty' }, T0).state;
      for (const id of factionIds(state)) {
        const sent = send(world, state, { type: 'grant-concessions', holderId: id }, T0);
        if (sent.ok) state = sent.state;
      }
      return [settle(state, 0), T0 + MS_PER_HOUR] as const;
    })();
    // Away for three weeks with the Final Warning unseen, harsh choices still landing.
    const harsh = scheduleTimer(
      zero,
      { kind: HARSH, duration: gameDays(30), payload: null, owner: 'a' },
      T0,
      harshKinds,
    );
    if (!harsh.ok) throw new Error(harsh.error.message);
    const away = advance(harshWorld, harsh.state, T0 + 21 * MS_PER_DAY).state;
    return [
      ['every faction at 0', zero, T0],
      ['after a purge', purged, T0],
      ['amnesty and concessions spent', spent[0], spent[1]],
      ['three weeks away', away, T0 + 21 * MS_PER_DAY],
    ];
  }

  it('leaves an affordable recovery action that alone lifts the people out of Hated', () => {
    for (const [name, state, at] of worstStates()) {
      expect(favorTier(peopleFavor(state, 'a', at) as number), name).toBe('hated');
      expect(hasFallen(state, 'a'), name).toBe(false);
      const lifting = recoveryOptions(state, 'a', at).filter((option) => {
        if (!option.available || option.action === 'relief') return false;
        const command =
          option.action === 'concessions'
            ? { type: 'grant-concessions', holderId: option.holderId }
            : option.action === 'amnesty'
              ? { type: 'grant-amnesty' }
              : { type: 'abdicate', confirm: true };
        const sent = send(world, state, command, at);
        return sent.ok && favorTier(peopleFavor(sent.state, 'a', at) as number) !== 'hated';
      });
      expect(lifting.length, name).toBeGreaterThan(0);
    }
  });
});

/** A stand-in for later systems' choices: every 20 game days, the Crew +10 or −10, with ripples. */
const CHOICE = 'test-rippling-choice';
const choiceKinds = defineTimerKinds({
  [CHOICE]: timerKind(z.object({ sign: z.number() }), (state, timer, { now }) => {
    const { sign } = timer.payload as { sign: number };
    const changed = changeFavorWithRipples(state, 'a', [{ holderId: 'crew', delta: 10 * sign }], {
      source: 'deliberate',
      reason: 'test',
      now,
    });
    const next = scheduleTimer(
      changed.state,
      { kind: CHOICE, duration: gameDays(20), payload: { sign: -sign }, owner: 'a' },
      now,
      choiceKinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: changed.events };
  }),
});

describe('fading and ripples in one advance or many (AR-0119, AR-0120)', () => {
  it('give the same result over two weeks of choices, however catch-up is sliced', () => {
    const settled = settle(everyone('fading-ripples', 30), 20);
    const timerKinds = defineTimerKinds({ ...rules.timerKinds, ...choiceKinds });
    const scheduled = scheduleTimer(
      settled,
      { kind: CHOICE, duration: gameDays(20), payload: { sign: 1 }, owner: 'a' },
      T0,
      choiceKinds,
    );
    if (!scheduled.ok) throw new Error(scheduled.error.message);
    const start = scheduled.state;
    const script: CatchUpScript = {
      name: 'fading and ripples',
      start,
      commands: rules.commands,
      timerKinds,
      script: [
        { at: T0 + 2 * MS_PER_HOUR, commanderId: 'a', command: { type: 'grant-amnesty' } },
        {
          at: T0 + 3 * MS_PER_DAY,
          commanderId: 'a',
          command: { type: 'grant-concessions', holderId: 'crew' },
        },
        {
          at: T0 + 8 * MS_PER_DAY,
          commanderId: 'a',
          command: { type: 'grant-concessions', holderId: 'guard' },
        },
      ],
      target: T0 + 14 * MS_PER_DAY,
    };
    const { runs, differences } = compareCatchUp(script, [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'every', ms: MS_PER_DAY },
      { kind: 'random', seed: 'fading-ripples', minMs: 1, maxMs: 2 * MS_PER_DAY },
    ]);
    expect(differences).toEqual([]);
    // The choices rippled, and every command landed.
    const run = runs[0];
    expect(favorOf(run?.state as GalaxyState, 'a').log.some((e) => e.via !== undefined)).toBe(true);
    expect(run?.rejections).toEqual([]);
  });
});
