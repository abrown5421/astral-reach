// Atrocities (AR-0124; 0063 k4, k5, 0099 F3, F5): the victim to Hated, everyone who learns −20,
// a species extermination counted twice, the one-tier cap for internal factions, and the record
// public to those who detected the perpetrator.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import { defineViewParts, viewFor } from '../views/index.js';
import {
  addFavorHolder,
  ATROCITY_EVENT,
  atrocitiesOf,
  atrocitiesPart,
  atrocityLossAtContact,
  commitAtrocity,
  emergeFaction,
  favorWith,
  oneTierFloor,
  type AtrocitiesPart,
} from './index.js';

const SECTOR = 's-2--1';
const at = { now: T0 };
const value = (state: GalaxyState, id: string) => favorWith(state, 'a', id, T0) as number;

/** Commander a has met Enclaves 1 (Friendly, 70) and 2 (Neutral, 50). */
function met(): GalaxyState {
  let state = addFavorHolder(departmentsGalaxy('atrocity'), 'a', 'enclave-1', 'enclave', 70, T0);
  state = addFavorHolder(state, 'a', 'enclave-2', 'enclave', 50, T0);
  return state;
}

describe('an Atrocity (0099 F5)', () => {
  it('sends the victim to Hated and costs every holder that has met the Commander 20', () => {
    const done = commitAtrocity(
      met(),
      'a',
      { kind: 'traced-pathogen', victim: 'enclave-2', sectorId: SECTOR },
      at,
    );
    expect(value(done.state, 'enclave-2')).toBe(0);
    expect(value(done.state, 'enclave-1')).toBe(50);
    expect(value(done.state, 'ari')).toBe(55);
    // Internal factions: 60 − 20 would leave Friendly by more than a tier; they stop at the
    // bottom of Neutral.
    expect(value(done.state, 'crew')).toBeCloseTo(oneTierFloor(60), 9);
    expect(value(done.state, 'ari-loyalists')).toBeCloseTo(oneTierFloor(60), 9);
    expect(done.events[0]).toEqual({
      kind: ATROCITY_EVENT,
      commanderId: 'a',
      data: { kind: 'traced-pathogen', victim: 'enclave-2', sectorId: SECTOR, count: 1 },
    });
    expect(tuning.favor.atrocityLoss.value).toBe(20);
    expect(tuning.favor.atrocityLoss.source).toEqual({ settled: '0099' });
  });

  it('counts a species extermination twice, as one event', () => {
    const done = commitAtrocity(
      met(),
      'a',
      { kind: 'species-extermination', victim: 'enclave-2', sectorId: SECTOR },
      at,
    );
    expect(done.atrocities).toHaveLength(2);
    expect(atrocitiesOf(done.state, 'a')).toHaveLength(2);
    expect(value(done.state, 'enclave-1')).toBe(30);
    expect(value(done.state, 'ari')).toBe(35);
    // −40 asked of the Crew, but one event drops a faction at most one tier.
    expect(value(done.state, 'crew')).toBeCloseTo(oneTierFloor(60), 9);
  });

  it('keeps the one-tier cap for an internal faction victim', () => {
    const state = emergeFaction(met(), 'a', 'conquest', T0).state; // conquered-1 at 20 (Hostile)
    const done = commitAtrocity(
      state,
      'a',
      { kind: 'conquered-extermination', victim: 'conquered-1', sectorId: SECTOR },
      at,
    );
    expect(value(done.state, 'conquered-1')).toBeCloseTo(oneTierFloor(20), 9);
  });

  it('reaches holders in the sector the Commander has not met at first contact', () => {
    const done = commitAtrocity(
      met(),
      'a',
      { kind: 'species-extermination', victim: 'enclave-2', sectorId: SECTOR },
      at,
    );
    expect(atrocityLossAtContact(done.state, 'a', 'enclave-9', SECTOR)).toBe(40);
    expect(atrocityLossAtContact(done.state, 'a', 'enclave-9', 's-0-0')).toBe(0);
    expect(atrocityLossAtContact(done.state, 'a', 'enclave-2', SECTOR)).toBe(0);
  });

  it('is kept for good, with its kind, victim, time and sector', () => {
    const later = { now: T0 + 1_000 };
    let state = commitAtrocity(
      met(),
      'a',
      { kind: 'purge', victim: 'ari-loyalists', sectorId: SECTOR },
      at,
    ).state;
    state = commitAtrocity(
      state,
      'a',
      { kind: 'traced-pathogen', victim: 'enclave-1', sectorId: 's-0-0' },
      later,
    ).state;
    expect(atrocitiesOf(state, 'a')).toEqual([
      { kind: 'purge', victim: 'ari-loyalists', at: T0, sectorId: SECTOR },
      { kind: 'traced-pathogen', victim: 'enclave-1', at: T0 + 1_000, sectorId: 's-0-0' },
    ]);
  });
});

describe('Atrocities are public (design rule 2)', () => {
  it('show to Commanders who detected the perpetrator, and to no one else', () => {
    let state = departmentsGalaxy('public', ['a', 'b', 'c']);
    state = addFavorHolder(state, 'a', 'enclave-2', 'enclave', 50, T0);
    state = commitAtrocity(
      state,
      'a',
      { kind: 'traced-pathogen', victim: 'enclave-2', sectorId: SECTOR },
      at,
    ).state;
    const part = atrocitiesPart((_, viewer) => (viewer === 'b' ? ['a'] : []));
    const views = defineViewParts({ atrocities: part });
    const read = (viewer: string) => {
      const view = viewFor(state, viewer, T0, views);
      if (!view.ok) throw new Error(view.error.message);
      return view.view.parts['atrocities'] as AtrocitiesPart;
    };
    expect(read('a').own).toHaveLength(1);
    expect(read('b')).toEqual({
      own: [],
      known: [{ commanderId: 'a', atrocities: atrocitiesOf(state, 'a') }],
    });
    expect(read('c')).toEqual({ own: [], known: [] });
  });
});
