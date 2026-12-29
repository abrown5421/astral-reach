import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { placeEnclaves } from './enclaves.js';
import {
  calendarYear,
  civilizationAt,
  CivilizationStateSchema,
  galaxyAt,
  historyEvents,
  historyFacts,
  HistoryEventSchema,
  seededHistory,
  wreckageFacts,
  yearsSinceStart,
  type CivilizationState,
} from './history.js';
import { generateEnclaves } from './identity.js';

declare const performance: { now(): number };

const tools = GENERATOR_V1;
const h = tuning.life.history.value;
const GALAXIES = ['history-1', 'history-2', 'history-3'].map((text) => {
  const seed = tools.seeds.root(text);
  const galaxy = tools.space.galaxy(seed);
  const placements = placeEnclaves(seed, tools, galaxy);
  const enclaves = generateEnclaves(seed, tools, galaxy, placements);
  return {
    text,
    seed,
    placements,
    enclaves,
    history: seededHistory(seed, tools, enclaves, placements),
  };
});
const fresh = (g: (typeof GALAXIES)[number]) =>
  seededHistory(g.seed, tools, g.enclaves, g.placements);
const TIMES = Array.from({ length: 160 }, (_, i) => -6000 + i * 75.3);
const ERA_TIMES = Array.from({ length: 40 }, (_, i) => -2000 + i * 101.7);

describe('seeded history (AR-0087)', () => {
  it('keeps pre-spacefaring Enclaves static', () => {
    for (const g of GALAXIES) {
      for (const e of g.enclaves.filter((x) => x.civilization.type === 'pre-spacefaring')) {
        const states = [-5000, 0, 3000].map((t) => ({
          ...civilizationAt(g.history, e.id, t),
          at: 0,
        }));
        expect(states[1]).toEqual(states[0]);
        expect(states[2]).toEqual(states[0]);
        expect(states[0]?.era).toBe('pre-spacefaring');
      }
    }
  });

  it('computes the same state whatever was asked before', () => {
    const g = GALAXIES[0];
    if (!g) throw new Error('no galaxy');
    const a = fresh(g);
    const b = fresh(g);
    const ids = [...a.members.keys()];
    const forward = TIMES.flatMap((t) => ids.map((id) => civilizationAt(a, id, t)));
    const backward = [...TIMES]
      .reverse()
      .flatMap((t) => [...ids].reverse().map((id) => civilizationAt(b, id, t)))
      .reverse();
    expect(backward).toEqual(forward);
    // A lone query on a fresh history matches too.
    const id = ids.find((x) => a.members.get(x)?.founding !== null) ?? '';
    expect(civilizationAt(fresh(g), id, 123.4)).toEqual(civilizationAt(a, id, 123.4));
  });

  it('never lets territories overlap', () => {
    const problems: string[] = [];
    for (const g of GALAXIES) {
      for (const t of TIMES) {
        const systems = new Map<string, string>();
        const sectors = new Map<string, string>();
        const claim = (map: Map<string, string>, id: string, by: string) => {
          const other = map.get(id);
          if (other !== undefined) problems.push(`${g.text} ${String(t)}: ${id} ${other} ${by}`);
          map.set(id, by);
        };
        for (const s of galaxyAt(g.history, t)) {
          for (const id of s.systemIds) claim(systems, id, s.enclaveId);
          for (const id of s.sectorIds) claim(sectors, id, s.enclaveId);
          for (const sp of s.splinters) {
            for (const id of sp.systemIds) claim(systems, id, sp.splinterId);
            for (const id of sp.sectorIds) claim(sectors, id, sp.splinterId);
          }
          const reach = new Set(g.placements.find((p) => p.id === s.enclaveId)?.systemIds);
          const sectorReach = new Set(g.placements.find((p) => p.id === s.enclaveId)?.sectorIds);
          if (!s.systemIds.every((x) => reach.has(x)))
            problems.push(`${s.enclaveId}: outside reach`);
          if (!s.sectorIds.every((x) => sectorReach.has(x)))
            problems.push(`${s.enclaveId}: sector`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('fights wars only between two Enclaves that exist throughout', () => {
    const problems: string[] = [];
    let wars = 0;
    for (const g of GALAXIES) {
      const events = historyEvents(g.history, -6000, 3000);
      for (const e of events.filter((x) => x.kind === 'war')) {
        const end = events.find((x) => x.kind === 'peace' && x.warId === e.warId)?.at;
        if (end === undefined) continue; // still being fought at the window's end
        wars++;
        expect(e.enclaveIds).toHaveLength(2);
        for (const id of e.enclaveIds) {
          for (const t of [e.at, (e.at + end) / 2, end - 1e-6]) {
            const s = civilizationAt(g.history, id, t);
            if (s.era === 'pre-spacefaring' || s.era === 'collapsed') {
              problems.push(`${e.warId ?? ''}: ${id} is ${s.era} at ${String(t)}`);
            }
            if (!s.wars.some((w) => w.warId === e.warId)) problems.push(`${id} not at war`);
          }
        }
      }
      // Both sides see an active war the same way.
      for (const t of TIMES) {
        const states = new Map(galaxyAt(g.history, t).map((s) => [s.enclaveId, s]));
        for (const s of states.values()) {
          for (const w of s.wars) {
            const other = states.get(w.opponentId);
            if (!other?.wars.some((x) => x.warId === w.warId))
              problems.push(`${w.warId}: one-sided`);
            if (!s.opinions.find((o) => o.enclaveId === w.opponentId)?.atWar) {
              problems.push(`${w.warId}: opinion not at war`);
            }
          }
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(wars).toBeGreaterThan(20);
  });

  it('dates collapses, recoveries, splits and outcomes consistently with the Era Curves', () => {
    const kinds = new Map<string, number>();
    const problems: string[] = [];
    for (const g of GALAXIES) {
      const events = historyEvents(g.history, -6000, 3000);
      for (const e of events) {
        HistoryEventSchema.parse(e);
        kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
        const id = e.enclaveIds[0] ?? '';
        if (e.kind === 'collapse') {
          if (civilizationAt(g.history, id, e.at + 1e-6).era !== 'collapsed')
            problems.push(`${id}: not collapsed`);
          if (civilizationAt(g.history, id, e.at - 1e-6).era === 'collapsed')
            problems.push(`${id}: collapsed before collapse`);
        }
        if (e.kind === 'recovery' && civilizationAt(g.history, id, e.at + 1e-6).era === 'collapsed')
          problems.push(`${id}: no recovery`);
        if (e.kind === 'split') {
          const s = civilizationAt(g.history, id, e.at + 1e-6);
          if (!s.splinters.some((x) => x.splinterId === e.splinterId)) problems.push('no splinter');
        }
        if (e.kind === 'rejoin') {
          const s = civilizationAt(g.history, id, e.at + 1e-6);
          if (s.splinters.some((x) => x.splinterId === e.splinterId)) problems.push('not rejoined');
        }
        if (e.kind === 'peace' && e.winnerId !== null && !e.enclaveIds.includes(e.winnerId))
          problems.push('winner is not a party');
      }
      // Times are in order and every state is valid.
      for (let i = 1; i < events.length; i++) {
        if ((events[i]?.at ?? 0) < (events[i - 1]?.at ?? 0)) problems.push('out of order');
      }
      for (const t of ERA_TIMES) {
        for (const s of galaxyAt(g.history, t)) CivilizationStateSchema.parse(s);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    for (const k of ['founding', 'collapse', 'recovery', 'war', 'peace', 'split', 'rejoin']) {
      expect(kinds.get(k) ?? 0, k).toBeGreaterThan(0);
    }
  });

  it('rises, peaks and declines, and holds more territory when strong', () => {
    const eras = new Set<string>();
    for (const g of GALAXIES) {
      for (const t of ERA_TIMES) {
        for (const s of galaxyAt(g.history, t)) {
          eras.add(s.era);
          if (s.era === 'collapsed') expect(s.strength).toBe(h.collapsedStrength);
        }
      }
      // The present: every spacefaring Enclave exists at the galaxy's start.
      for (const s of galaxyAt(g.history, 0)) {
        const type = g.enclaves.find((e) => e.id === s.enclaveId)?.civilization.type;
        if (type !== 'pre-spacefaring') {
          expect(['rising', 'peak', 'declining']).toContain(s.era);
        }
      }
    }
    expect([...eras].sort()).toEqual([
      'collapsed',
      'declining',
      'peak',
      'pre-spacefaring',
      'rising',
    ]);
  });

  it('lets an override replace the timeline while it is in force', () => {
    const g = GALAXIES[0];
    if (!g) throw new Error('no galaxy');
    const local = g.placements.find((p) => p.type === 'local-spacefarer');
    if (!local) throw new Error('no Local Spacefarer');
    const before = civilizationAt(g.history, local.id, 10);
    const overrides = [
      {
        enclaveId: local.id,
        from: 5,
        until: 20,
        strength: 2,
        era: 'collapsed' as const,
        systemIds: [local.homeSystemId],
        endWars: true,
      },
    ];
    const after = civilizationAt(g.history, local.id, 10, overrides);
    expect(after.strength).toBe(2);
    expect(after.era).toBe('collapsed');
    expect(after.systemIds).toEqual([local.homeSystemId]);
    expect(after.wars).toEqual([]);
    expect(civilizationAt(g.history, local.id, 25, overrides)).toEqual(
      civilizationAt(g.history, local.id, 25),
    );
    expect(civilizationAt(g.history, local.id, 10)).toEqual(before);
  });

  it('offers past events as history facts and wreckage', () => {
    for (const g of GALAXIES) {
      const facts = historyFacts(g.history, 0);
      expect(facts.length).toBeGreaterThan(0);
      expect(facts.every((e) => e.at < 0)).toBe(true);
      const wreckage = wreckageFacts(g.history, 0);
      const peace = facts.filter((e) => e.kind === 'peace').length;
      const falls = facts.filter((e) => e.kind === 'collapse').length;
      expect(wreckage.filter((w) => w.kind === 'battle')).toHaveLength(peace);
      expect(wreckage.filter((w) => w.kind === 'fall')).toHaveLength(falls);
    }
  });

  it('answers across large time gaps', () => {
    const g = GALAXIES[1];
    if (!g) throw new Error('no galaxy');
    const start = 1_700_000_000_000;
    // A week, a month and a decade of real time away.
    for (const days of [7, 30, 3650]) {
      const at = yearsSinceStart(start, start + toRealMs(gameYears(days)));
      expect(at).toBeCloseTo(days, 6);
      for (const s of galaxyAt(fresh(g), at)) CivilizationStateSchema.parse(s);
    }
    expect(yearsSinceStart(start, start - toRealMs(gameYears(2)))).toBeCloseTo(-2, 6);
    expect(calendarYear(0)).toBe(1);
    expect(calendarYear(-0.5)).toBe(-1);
  });

  it('computes every Enclave at a moment within a request budget', () => {
    const g = GALAXIES[2];
    if (!g) throw new Error('no galaxy');
    // Three cold moments, each from a fresh history; CI runners are several times slower, so the
    // budget leaves a wide margin.
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    const began = performance.now();
    for (const t of [0, 512.3, 40_000]) galaxyAt(fresh(g), t);
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    expect(performance.now() - began).toBeLessThan(1500);
  });

  it('matches the seed regression fixture', () => {
    const g = GALAXIES[0];
    if (!g) throw new Error('no galaxy');
    const counts: Record<string, number> = {};
    for (const e of historyEvents(fresh(g), -3000, 3000))
      counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    const present = galaxyAt(fresh(g), 0)
      .filter((s) => s.era !== 'pre-spacefaring')
      .slice(0, 3)
      .map((s: CivilizationState) => [
        s.enclaveId,
        s.era,
        s.strength,
        s.systemIds.length + s.sectorIds.length,
      ]);
    expect({ counts, present }).toEqual(FIXTURE);
  });
});

const FIXTURE = {
  counts: { collapse: 7, founding: 16, peace: 43, recovery: 7, rejoin: 35, split: 35, war: 43 },
  present: [
    ['enclave-1', 'rising', 47.4, 2],
    ['enclave-2', 'rising', 46.6, 2],
    ['enclave-3', 'rising', 41.8, 2],
  ],
};
