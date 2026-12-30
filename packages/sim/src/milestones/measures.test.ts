// Civilization measures (AR-0111): each measure on fixture states, through stand-in providers for the
// systems later epics build.

import { describe, expect, it } from 'vitest';
import { departmentsGalaxy, must, standInWorld, T0, withCrew } from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import {
  civilizationMeasures,
  criterionMet,
  criterionValue,
  MEASURE_PROVIDERS,
  milestone,
  withProviders,
  type HoldingFact,
  type PartnerFact,
  type StructureFact,
} from './index.js';

const holding = (
  id: string,
  systemId: string,
  sectorId: string,
  distanceFromCapitalLy = 10,
): HoldingFact => ({ id, systemId, sectorId, distanceFromCapitalLy });

const partner = (id: string, overrides: Partial<PartnerFact> = {}): PartnerFact => ({
  id,
  kind: 'enclave',
  interstellarPower: false,
  favor: null,
  alliance: false,
  tradeAgreement: false,
  ...overrides,
});

/** Fixture providers: everything later epics will provide, for one Commander. */
function fixture(
  facts: {
    holdings?: HoldingFact[];
    home?: { systemId: string; sectorId: string } | null;
    structures?: StructureFact[];
    partners?: PartnerFact[][];
    population?: number[];
    flags?: Partial<
      Record<
        'arrivalSystemMapped' | 'homeWorldFounded' | 'firstWaveAwake' | 'firstHarvest',
        boolean
      >
    >;
  } = {},
) {
  return withProviders(MEASURE_PROVIDERS, {
    population: (facts.population ?? []).map((n) => () => n),
    holdings: [() => facts.holdings ?? []],
    home: () => facts.home ?? null,
    structures: [() => facts.structures ?? []],
    partners: (facts.partners ?? []).map((list) => () => list),
    flags: Object.fromEntries(
      Object.entries(facts.flags ?? {}).map(([flag, value]) => [flag, [() => value]]),
    ),
  });
}

describe('civilization measures (AR-0111)', () => {
  it('give nothing for systems not built yet, except the start, crew and departments', () => {
    const state = departmentsGalaxy();
    const m = civilizationMeasures(state, 'a');
    // Nine departments of 10 crew each (the kit's reference) and their nine heads.
    expect(m.population).toBe(99);
    expect(m.holdings).toBe(0);
    expect(m.systemsWithHoldings).toBe(0);
    expect(m.sectorsWithHoldings).toBe(0);
    expect(m.systemsInBestSector).toBe(0);
    expect(m.farthestHoldingLy).toBe(0);
    expect(m.structuresWeighted).toBe(0);
    expect(m.homeWorldStructures(1)).toBe(0);
    expect(m.departmentsAtLevel(1)).toBe(9);
    expect(m.departmentsAtLevel(2)).toBe(0);
    expect(m.influencePartners).toBe(0);
    expect(m.interstellarPowerPartners(null)).toBe(0);
    expect(m.flags).toEqual({
      started: true,
      arrivalSystemMapped: false,
      homeWorldFounded: false,
      firstWaveAwake: false,
      firstHarvest: false,
    });
    expect(civilizationMeasures(state, 'nobody').flags.started).toBe(false);
    expect(civilizationMeasures(state, 'nobody').population).toBe(0);
  });

  it('count awake people: crew in departments, in transfer and the heads; never cryo', () => {
    let state = withCrew(departmentsGalaxy(), 'a', 'science', 4);
    expect(civilizationMeasures(state, 'a').population).toBe(93);
    // Crew in transfer count for no department, but they are still awake people.
    const world = standInWorld();
    state = must(
      world,
      state,
      { type: 'transfer-crew', from: 'tactical', to: 'science', count: 3 },
      T0 + MS_PER_HOUR,
    ).state;
    expect(civilizationMeasures(state, 'a').population).toBe(93);
    // A head who leaves is one fewer person until a candidate is chosen.
    const own = state.departments['a'];
    if (own === undefined) throw new Error('no departments');
    state = {
      ...state,
      departments: { ...state.departments, a: { ...own, science: { ...own.science, head: null } } },
    };
    expect(civilizationMeasures(state, 'a').population).toBe(92);
    // Colonists, soldiers and integrated peoples come from their own sources (E20, E21, E28);
    // passengers in cryo have no source, so they never count.
    const more = fixture({ population: [500, 40] });
    expect(civilizationMeasures(state, 'a', more).population).toBe(632);
  });

  it('count holdings, systems and sectors with holdings, the best sector and the farthest holding', () => {
    const providers = fixture({
      home: { systemId: 'sys-home', sectorId: 'sec-1' },
      holdings: [
        holding('moon', 'sys-home', 'sec-1', 0),
        holding('h1', 'sys-a', 'sec-1', 40),
        holding('h2', 'sys-a', 'sec-1', 40),
        holding('h3', 'sys-b', 'sec-1', 120),
        holding('h4', 'sys-c', 'sec-2', 3100),
      ],
    });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    expect(m.holdings).toBe(5);
    expect(m.systemsWithHoldings).toBe(4); // home, a, b, c
    expect(m.sectorsWithHoldings).toBe(2);
    expect(m.systemsInBestSector).toBe(3); // home, a and b in sector 1
    expect(m.farthestHoldingLy).toBe(3100);
  });

  it('count the home system and sector once founded, with no other holdings', () => {
    const providers = fixture({ home: { systemId: 'sys-home', sectorId: 'sec-1' } });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    expect(m.holdings).toBe(0);
    expect(m.systemsWithHoldings).toBe(1);
    expect(m.sectorsWithHoldings).toBe(1);
    expect(m.systemsInBestSector).toBe(1);
    // So "a holding in another system" (Interstellar Colony) needs a second system.
    const core = milestone(10).core[0];
    if (core === undefined) throw new Error('no core');
    expect(criterionMet(m, core)).toBe(false);
  });

  it('weigh structures by Mark and count those on the home world', () => {
    const providers = fixture({
      structures: [
        { mark: 1, onHomeWorld: true },
        { mark: 2, onHomeWorld: true },
        { mark: 3, onHomeWorld: true },
        { mark: 2, onHomeWorld: false },
        { mark: 1, onHomeWorld: false },
      ],
    });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    expect(m.structuresWeighted).toBe(1 + 2 + 3 + 2 + 1);
    expect(m.homeWorldStructures(1)).toBe(3);
    expect(m.homeWorldStructures(2)).toBe(2);
    expect(m.homeWorldStructures(3)).toBe(1);
  });

  it('count open departments at a level or higher', () => {
    const state = departmentsGalaxy();
    const own = state.departments['a'];
    if (own === undefined) throw new Error('no departments');
    const raised = {
      ...state,
      departments: {
        ...state.departments,
        a: {
          ...own,
          science: { ...own.science, level: 4 },
          medical: { ...own.medical, level: 2 },
          // A locked department never counts, whatever its level.
          farming: { ...own.farming, level: 5 },
        },
      },
    };
    const m = civilizationMeasures(raised, 'a');
    expect(m.departmentsAtLevel(1)).toBe(9);
    expect(m.departmentsAtLevel(2)).toBe(2);
    expect(m.departmentsAtLevel(4)).toBe(1);
    expect(m.departmentsAtLevel(5)).toBe(0);
  });

  it('count each Influence Partner once, whichever way and from however many sources it qualifies', () => {
    const providers = fixture({
      partners: [
        // Favor (E12): Enclaves at Friendly or better qualify.
        [
          partner('veil', { favor: 'friendly', interstellarPower: true }),
          partner('orrin', { favor: 'neutral' }),
          partner('kesh', { favor: 'loved' }),
        ],
        // Diplomacy (E24): alliances; trade (E16): standing agreements.
        [
          partner('veil', { favor: 'friendly', alliance: true }),
          partner('orrin', { tradeAgreement: true }),
          partner('commander-b', { kind: 'commander', alliance: true }),
          partner('commander-c', { kind: 'commander' }),
        ],
      ],
    });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    // veil (favor and alliance), orrin (trade, though only Neutral), kesh, commander-b; not commander-c.
    expect(m.influencePartners).toBe(4);
    expect(m.interstellarPowerPartners(null)).toBe(1);
    expect(m.interstellarPowerPartners('allied')).toBe(0);
  });

  it('count Interstellar Power partners at a minimum favor tier', () => {
    const providers = fixture({
      partners: [
        [
          partner('ip-1', { interstellarPower: true, favor: 'allied' }),
          partner('ip-2', { interstellarPower: true, favor: 'loved' }),
          partner('ip-3', { interstellarPower: true, favor: 'friendly' }),
          partner('ip-4', { interstellarPower: true, favor: 'unfriendly', tradeAgreement: true }),
          partner('ip-5', { interstellarPower: true, favor: 'neutral' }), // not a partner
        ],
      ],
    });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    expect(m.influencePartners).toBe(4);
    expect(m.interstellarPowerPartners(null)).toBe(4);
    expect(m.interstellarPowerPartners('friendly')).toBe(3);
    expect(m.interstellarPowerPartners('allied')).toBe(2);
    expect(m.interstellarPowerPartners('loved')).toBe(1);
  });

  it('raise a flag when any of its sources says so', () => {
    const providers = withProviders(fixture({ flags: { homeWorldFounded: false } }), {
      flags: { homeWorldFounded: [() => true] },
    });
    expect(civilizationMeasures(departmentsGalaxy(), 'a', providers).flags.homeWorldFounded).toBe(
      true,
    );
  });

  it('give each milestone criterion its value', () => {
    const providers = fixture({
      population: [401], // 99 crew and heads + 401 = 500
      flags: { firstWaveAwake: true, firstHarvest: true },
    });
    const m = civilizationMeasures(departmentsGalaxy(), 'a', providers);
    expect(milestone(1).core.map((c) => criterionValue(m, c))).toEqual([1]);
    expect(milestone(2).core.map((c) => criterionMet(m, c))).toEqual([false]);
    expect(milestone(4).core.map((c) => criterionMet(m, c))).toEqual([true, true]);
    expect(milestone(5).core.map((c) => criterionValue(m, c))).toEqual([500]);
    expect(milestone(5).core.every((c) => criterionMet(m, c))).toBe(true);
  });
});
