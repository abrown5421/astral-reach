// Seeded history (AR-0087, 0095 L5, 0030): each spacefaring Enclave's Era Curve, territory, wars,
// splits and collapses as a function of the galaxy seed and game time. Every value is computed
// directly for the moment asked; nothing steps through time. A query reads only the few epochs
// around its moment, from seeded streams keyed by Enclave and epoch, so the answer never depends on
// what was asked before.
//
// Time is game years from the galaxy's start (negative in the past). An Era Curve is a seeded
// strength at each epoch boundary and a seeded peak inside each epoch, eased between. A boundary
// below the collapse line is a collapse around it; the Enclave recovers when it ends. Territory is
// the share of the Enclave's reach (its placed systems, or a Power's sectors, home first) its
// strength holds, so territories never overlap. Enclaves whose reaches touch may fight one war per
// epoch, only while both exist (founded and not collapsed); the stronger by its Era Curve at the
// war's end wins, or it ends in stalemate. A Splinter takes the outer part of its parent's reach
// for a while, then rejoins.
//
// Pre-spacefaring Enclaves are static. Stored player-caused changes win over the timeline through
// overrides (0030); this module applies them but never makes them.

import { z } from 'zod';
import type { Seed } from '../rng/index.js';
import { distance, type GenerationTools, type Point } from '../space/shape.js';
import { GAME_MS_PER_YEAR } from '../time/constants.js';
import { toGameDuration } from '../time/duration.js';
import { tuning } from '../tuning/index.js';
import type { EnclavePlacement } from './enclaves.js';
import type { Enclave } from './schemas.js';

/** Where a civilization stands on its Era Curve. */
export const ERAS = ['pre-spacefaring', 'rising', 'peak', 'declining', 'collapsed'] as const;
export type Era = (typeof ERAS)[number];

/** The kinds of dated events in seeded history. */
export const HISTORY_EVENT_KINDS = [
  'founding',
  'collapse',
  'recovery',
  'war',
  'peace',
  'split',
  'rejoin',
] as const;
export type HistoryEventKind = (typeof HISTORY_EVENT_KINDS)[number];

const idSchema = z.string().min(1);
const percentSchema = z.number().min(0).max(100);
const PointSchema = z.strictObject({ x: z.number(), y: z.number() });

/**
 * A stored player-caused change that wins over the timeline while it is in force (0030): from
 * `from` (game years from the galaxy's start) until `until` (or for good when null). Later
 * overrides in the list win over earlier ones.
 */
export const CivilizationOverrideSchema = z.strictObject({
  enclaveId: idSchema,
  from: z.number().finite(),
  until: z.number().finite().nullable(),
  strength: percentSchema.optional(),
  era: z.enum(ERAS).optional(),
  systemIds: z.array(idSchema).optional(),
  sectorIds: z.array(idSchema).optional(),
  opinions: z.record(idSchema, percentSchema).optional(),
  endWars: z.boolean().optional(),
});
export type CivilizationOverride = z.infer<typeof CivilizationOverrideSchema>;

/** A civilization's state at one moment. */
export const CivilizationStateSchema = z.strictObject({
  enclaveId: idSchema,
  at: z.number().finite(),
  era: z.enum(ERAS),
  strength: percentSchema,
  systemIds: z.array(idSchema),
  sectorIds: z.array(idSchema),
  opinions: z.array(
    z.strictObject({ enclaveId: idSchema, opinion: percentSchema, atWar: z.boolean() }),
  ),
  wars: z.array(z.strictObject({ warId: idSchema, opponentId: idSchema, since: z.number() })),
  splinters: z.array(
    z.strictObject({
      splinterId: idSchema,
      factionId: idSchema.nullable(),
      systemIds: z.array(idSchema),
      sectorIds: z.array(idSchema),
      since: z.number(),
    }),
  ),
});
export type CivilizationState = z.infer<typeof CivilizationStateSchema>;

/** A dated event: history facts for text and for Scavenger Clan wreckage. */
export const HistoryEventSchema = z.strictObject({
  kind: z.enum(HISTORY_EVENT_KINDS),
  at: z.number().finite(),
  enclaveIds: z.array(idSchema).min(1).max(2),
  warId: idSchema.nullable(),
  winnerId: idSchema.nullable(),
  splinterId: idSchema.nullable(),
  factionId: idSchema.nullable(),
  position: PointSchema,
});
export type HistoryEvent = z.infer<typeof HistoryEventSchema>;

/** Wreckage left in the galaxy by history: a battle's site or a fallen Enclave's home. */
export interface WreckageFact {
  readonly kind: 'battle' | 'fall';
  readonly at: number;
  readonly position: Point;
  readonly enclaveIds: readonly string[];
}

/** One Enclave as history sees it. */
export interface HistoryMember {
  readonly index: number;
  readonly enclave: Enclave;
  readonly placement: EnclavePlacement;
  /** Systems (Local Spacefarer) or sectors (Interstellar Power) it can hold, home first. */
  readonly holdings: readonly string[];
  /** When it took to space, or null for a pre-spacefaring Enclave. */
  readonly founding: number | null;
  /** Spacefaring Enclaves whose reach touches its own. */
  readonly contacts: readonly string[];
}

/** A galaxy's seeded history. Build one per request; it holds no state between requests. */
export interface SeededHistory {
  readonly seed: Seed;
  readonly tools: GenerationTools;
  readonly members: ReadonlyMap<string, HistoryMember>;
  /** The earliest founding, in game years from the galaxy's start. */
  readonly earliest: number;
  /** Per-request memo of seeded rolls; values depend only on their keys. */
  readonly memo: Map<string, unknown>;
}

interface Boundary {
  readonly value: number;
  readonly half: number;
}
interface Peak {
  readonly at: number;
  readonly value: number;
}
interface War {
  readonly id: string;
  readonly a: HistoryMember;
  readonly b: HistoryMember;
  readonly start: number;
  readonly end: number;
  readonly winnerId: string | null;
  readonly position: Point;
}
interface Split {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  readonly holdings: readonly string[];
  readonly factionId: string | null;
}

const H = () => tuning.life.history.value;

/** Game years from the galaxy's start at real time `nowMs`. */
export function yearsSinceStart(galaxyStartMs: number, nowMs: number): number {
  const sign = nowMs < galaxyStartMs ? -1 : 1;
  return (sign * toGameDuration(Math.abs(nowMs - galaxyStartMs))) / GAME_MS_PER_YEAR;
}

/** The calendar year (0104) holding a moment; years before the start count down from -1. */
export function calendarYear(at: number): number {
  return at >= 0 ? Math.floor(at) + 1 : Math.floor(at);
}

/** Builds the seeded history of a galaxy's Enclaves (from AR-0085 and AR-0086). */
export function seededHistory(
  galaxySeed: Seed,
  tools: GenerationTools,
  enclaves: readonly Enclave[],
  placements: readonly EnclavePlacement[],
): SeededHistory {
  const h = H();
  const byId = new Map(placements.map((p) => [p.id, p]));
  const base = enclaves.map((enclave, index) => {
    const placement = byId.get(enclave.id);
    if (!placement) throw new Error(`No placement for ${enclave.id}.`);
    const type = enclave.civilization.type;
    const spacefaring = type !== 'pre-spacefaring';
    const t = type === 'interstellar-power' ? 1 : 0;
    const [lo, hi] = h.founding[t];
    const founding = spacefaring
      ? tools.rng(tools.seeds.stream(galaxySeed, 'history', `${enclave.id}:founding`)).range(lo, hi)
      : null;
    return {
      index,
      enclave,
      placement,
      holdings: type === 'interstellar-power' ? placement.sectorIds : placement.systemIds,
      founding,
      reach: spacefaring ? h.reach[t] : 0,
    };
  });
  const members = new Map<string, HistoryMember>();
  for (const m of base) {
    const contacts =
      m.founding === null
        ? []
        : base
            .filter(
              (o) =>
                o !== m &&
                o.founding !== null &&
                distance(o.placement.homePosition, m.placement.homePosition) <= o.reach + m.reach,
            )
            .map((o) => o.enclave.id);
    members.set(m.enclave.id, {
      index: m.index,
      enclave: m.enclave,
      placement: m.placement,
      holdings: m.holdings,
      founding: m.founding,
      contacts,
    });
  }
  const foundings = base.flatMap((m) => (m.founding === null ? [] : [m.founding]));
  const earliest = foundings.reduce((a, b) => Math.min(a, b), 0);
  return { seed: galaxySeed, tools, members, earliest, memo: new Map() };
}

// ---------------------------------------------------------------------------------------------
// Seeded pieces, each from its own stream.

function memo<T>(history: SeededHistory, key: string, make: () => T): T {
  if (history.memo.has(key)) return history.memo.get(key) as T;
  const value = make();
  history.memo.set(key, value);
  return value;
}

function rngFor(history: SeededHistory, key: string) {
  return history.tools.rng(history.tools.seeds.stream(history.seed, 'history', key));
}

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const ease = (a: number, b: number, x: number) => a + (b - a) * smooth(x);
const round1 = (n: number) => Math.round(n * 10) / 10;
const typeIndex = (m: HistoryMember): 0 | 1 =>
  m.enclave.civilization.type === 'interstellar-power' ? 1 : 0;

function firstBoundary(m: HistoryMember): number {
  return Math.floor((m.founding ?? 0) / H().epochYears) + 1;
}

function boundary(history: SeededHistory, m: HistoryMember, k: number): Boundary {
  return memo(history, `b:${m.enclave.id}:${String(k)}`, () => {
    const h = H();
    const r = rngFor(history, `${m.enclave.id}:boundary:${String(k)}`);
    const swing = r.range(-h.boundarySwing, h.boundarySwing);
    const half = r.range(h.collapseYears[0], h.collapseYears[1]) / 2;
    const stability = m.enclave.civilization.stability;
    let value = h.boundaryMean[typeIndex(m)] + swing + (stability - 50) * h.stabilityPull;
    if (k === 0) value = Math.max(value, h.presentFloor);
    return { value: clamp(value), half };
  });
}

function peak(history: SeededHistory, m: HistoryMember, k: number): Peak {
  return memo(history, `p:${m.enclave.id}:${String(k)}`, () => {
    const h = H();
    const r = rngFor(history, `${m.enclave.id}:peak:${String(k)}`);
    const at = (k + r.range(h.peakAt[0], h.peakAt[1])) * h.epochYears;
    const expansion = 0.5 + m.enclave.civilization.expansionism / 100;
    const rise = r.range(h.peakRise[0], h.peakRise[1]) * expansion;
    const top = Math.max(boundary(history, m, k).value, boundary(history, m, k + 1).value);
    return { at, value: clamp(top + rise) };
  });
}

/** The collapse around boundary `j`, if its strength falls below the collapse line. */
function collapseAt(
  history: SeededHistory,
  m: HistoryMember,
  j: number,
): { start: number; end: number } | null {
  if (m.founding === null || j <= firstBoundary(m)) return null;
  const b = boundary(history, m, j);
  if (b.value >= H().collapseBelow) return null;
  const center = j * H().epochYears;
  return { start: center - b.half, end: center + b.half };
}

function collapsed(history: SeededHistory, m: HistoryMember, t: number): boolean {
  const c = collapseAt(history, m, Math.round(t / H().epochYears));
  return c !== null && t >= c.start && t < c.end;
}

/** Strength on the Era Curve alone, or null before it took to space. */
function curve(history: SeededHistory, m: HistoryMember, t: number): number | null {
  if (m.founding === null || t < m.founding) return null;
  const E = H().epochYears;
  const kf = firstBoundary(m);
  if (t < kf * E) {
    const to = boundary(history, m, kf).value;
    return ease(H().foundingStrength, to, (t - m.founding) / (kf * E - m.founding));
  }
  const k = Math.floor(t / E);
  const p = peak(history, m, k);
  if (t < p.at) return ease(boundary(history, m, k).value, p.value, (t - k * E) / (p.at - k * E));
  return ease(p.value, boundary(history, m, k + 1).value, (t - p.at) / ((k + 1) * E - p.at));
}

function eraOf(history: SeededHistory, m: HistoryMember, t: number): Era {
  if (m.founding === null || t < m.founding) return 'pre-spacefaring';
  if (collapsed(history, m, t)) return 'collapsed';
  const E = H().epochYears;
  if (t < firstBoundary(m) * E) return 'rising';
  const p = peak(history, m, Math.floor(t / E));
  if (Math.abs(t - p.at) <= H().peakBand * E) return 'peak';
  return t < p.at ? 'rising' : 'declining';
}

/** True when the Enclave exists as a spacefaring power through the whole span. */
function existsThrough(history: SeededHistory, m: HistoryMember, s: number, e: number): boolean {
  if (m.founding === null || s < m.founding) return false;
  const E = H().epochYears;
  for (let j = Math.floor(s / E); j <= Math.ceil(e / E); j++) {
    const c = collapseAt(history, m, j);
    if (c && c.start <= e && c.end >= s) return false;
  }
  return true;
}

function pair(history: SeededHistory, x: string, y: string): [HistoryMember, HistoryMember] {
  const a = member(history, x);
  const b = member(history, y);
  return a.index < b.index ? [a, b] : [b, a];
}

/** The war two Enclaves fight in epoch `k`, if any. */
function warIn(history: SeededHistory, a: HistoryMember, b: HistoryMember, k: number): War | null {
  const id = `war:${a.enclave.id}:${b.enclave.id}:${String(k)}`;
  return memo(history, id, () => {
    const h = H();
    const r = rngFor(history, id);
    const roll = r.nextFloat();
    const start = (k + r.nextFloat()) * h.epochYears;
    const length = r.range(h.warYears[0], h.warYears[1]);
    const noise = r.range(-h.warNoise, h.warNoise);
    const hostility =
      (200 -
        a.enclave.civilization.diplomaticDisposition -
        b.enclave.civilization.diplomaticDisposition) /
      200;
    if (roll >= h.warChance * (0.5 + hostility)) return null;
    const end = start + length;
    if (!existsThrough(history, a, start, end) || !existsThrough(history, b, start, end)) {
      return null;
    }
    const diff = (curve(history, a, end) ?? 0) - (curve(history, b, end) ?? 0) + noise;
    const winnerId =
      Math.abs(diff) < h.stalemateMargin ? null : diff > 0 ? a.enclave.id : b.enclave.id;
    const pa = a.placement.homePosition;
    const pb = b.placement.homePosition;
    return {
      id,
      a,
      b,
      start,
      end,
      winnerId,
      position: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
    };
  });
}

/** The epochs whose wars can still matter at `t` (fighting, or recovering from). */
function warEpochs(t: number): number[] {
  const h = H();
  const first = Math.floor((t - h.warYears[1] - h.recoveryYears) / h.epochYears);
  const last = Math.floor(t / h.epochYears);
  const out: number[] = [];
  for (let k = first; k <= last; k++) out.push(k);
  return out;
}

/** Wars between two Enclaves that began by `t` and can still matter then. */
function pairWars(history: SeededHistory, x: string, y: string, t: number): War[] {
  const [a, b] = pair(history, x, y);
  return warEpochs(t).flatMap((k) => {
    const war = warIn(history, a, b, k);
    return war && war.start <= t ? [war] : [];
  });
}

function warsOf(history: SeededHistory, m: HistoryMember, t: number): War[] {
  return m.contacts.flatMap((c) => pairWars(history, m.enclave.id, c, t));
}

/** The split in epoch `k`, if one happens. */
function splitIn(history: SeededHistory, m: HistoryMember, k: number): Split | null {
  const id = `split:${m.enclave.id}:${String(k)}`;
  return memo(history, id, () => {
    const h = H();
    const r = rngFor(history, id);
    const roll = r.nextFloat();
    const when = r.nextFloat();
    const length = r.range(h.splitYears[0], h.splitYears[1]);
    const cut = r.nextFloat();
    const pick = r.nextFloat();
    const n = m.holdings.length;
    const c = m.enclave.civilization;
    if (m.founding === null || n < 2 || k < firstBoundary(m)) return null;
    if (roll >= h.splitChance * (1 - c.stability / 100)) return null;
    const E = h.epochYears;
    const p = peak(history, m, k);
    const start = p.at + when * ((k + 1) * E - p.at);
    // It rejoins before the next epoch's split could begin, so splits never overlap.
    const end = Math.min(start + length, (k + 1 + h.peakAt[0]) * E);
    const from = 1 + Math.min(n - 2, Math.floor(cut * (n - 1)));
    return {
      id: `${m.enclave.id}:splinter:${String(k)}`,
      start,
      end,
      holdings: m.holdings.slice(from),
      factionId: weightedFaction(m.enclave, pick),
    };
  });
}

function weightedFaction(enclave: Enclave, roll: number): string | null {
  const weights = enclave.factions.map((f) => 101 - f.loyalty);
  const total = weights.reduce((s, w) => s + w, 0);
  let left = roll * total;
  for (let i = 0; i < enclave.factions.length; i++) {
    left -= weights[i] ?? 0;
    if (left < 0) return enclave.factions[i]?.id ?? null;
  }
  return enclave.factions.at(-1)?.id ?? null;
}

function splitsOf(history: SeededHistory, m: HistoryMember, t: number): Split[] {
  const h = H();
  const out: Split[] = [];
  const first = Math.floor((t - h.splitYears[1]) / h.epochYears) - 1;
  for (let k = first; k <= Math.floor(t / h.epochYears); k++) {
    const s = splitIn(history, m, k);
    if (s && s.start <= t && t < s.end) out.push(s);
  }
  return out;
}

function member(history: SeededHistory, enclaveId: string): HistoryMember {
  const m = history.members.get(enclaveId);
  if (!m) throw new Error(`No Enclave ${enclaveId} in this history.`);
  return m;
}

function opinionAt(history: SeededHistory, x: string, y: string, t: number): number {
  const h = H();
  const [a, b] = pair(history, x, y);
  const E = h.epochYears;
  const k = Math.floor(t / E);
  const drift = (j: number) =>
    memo(history, `o:${a.enclave.id}:${b.enclave.id}:${String(j)}`, () =>
      rngFor(history, `opinion:${a.enclave.id}:${b.enclave.id}:${String(j)}`).range(
        -h.opinionDrift,
        h.opinionDrift,
      ),
    );
  const base =
    (a.enclave.civilization.diplomaticDisposition + b.enclave.civilization.diplomaticDisposition) /
    2;
  let opinion = clamp(base + ease(drift(k), drift(k + 1), (t - k * E) / E));
  for (const war of pairWars(history, x, y, t)) {
    if (t < war.end) return h.warOpinion;
    const healed = (t - war.end) / h.recoveryYears;
    if (healed < 1) opinion = Math.min(opinion, h.warOpinion + (opinion - h.warOpinion) * healed);
  }
  return opinion;
}

// ---------------------------------------------------------------------------------------------
// Queries.

/** A civilization's state at `at` (game years from the galaxy's start), after any overrides. */
export function civilizationAt(
  history: SeededHistory,
  enclaveId: string,
  at: number,
  overrides: readonly CivilizationOverride[] = [],
): CivilizationState {
  if (!Number.isFinite(at))
    throw new RangeError(`History time must be finite (got ${String(at)}).`);
  const m = member(history, enclaveId);
  const h = H();
  const home = m.placement.homeSystemId;
  const era = eraOf(history, m, at);
  let state: CivilizationState;
  if (era === 'pre-spacefaring') {
    state = {
      enclaveId,
      at,
      era,
      strength: round1(m.enclave.civilization.technologyLevel * h.preSpacefaringStrength),
      systemIds: [home],
      sectorIds: [],
      opinions: [],
      wars: [],
      splinters: [],
    };
  } else {
    const wars = warsOf(history, m, at);
    let strength: number;
    if (era === 'collapsed') strength = h.collapsedStrength;
    else {
      strength = curve(history, m, at) ?? 0;
      for (const war of wars) {
        if (at < war.end) strength -= h.warStrain;
        else if (war.winnerId !== null && war.winnerId !== enclaveId) {
          strength -= h.warLoss * Math.max(0, 1 - (at - war.end) / h.recoveryYears);
        }
      }
      strength = clamp(strength, 1);
    }
    const splits = splitsOf(history, m, at);
    const held =
      era === 'collapsed'
        ? m.holdings.slice(0, 1)
        : m.holdings.slice(
            0,
            Math.max(1, Math.round(Math.min(1, strength / h.fullTerritory) * m.holdings.length)),
          );
    const lost = new Set(splits.flatMap((s) => s.holdings));
    const kept = held.filter((x) => !lost.has(x));
    const power = typeIndex(m) === 1;
    const alive = era !== 'collapsed';
    state = {
      enclaveId,
      at,
      era,
      strength: round1(strength),
      systemIds: power ? [home] : kept,
      sectorIds: power && alive ? kept : [],
      opinions: alive
        ? m.contacts
            .map((c) => member(history, c))
            .filter(
              (c) => eraOf(history, c, at) !== 'pre-spacefaring' && !collapsed(history, c, at),
            )
            .map((c) => ({
              enclaveId: c.enclave.id,
              opinion: round1(opinionAt(history, enclaveId, c.enclave.id, at)),
              atWar: wars.some((w) => at < w.end && (w.a === c || w.b === c)),
            }))
        : [],
      wars: wars
        .filter((w) => at < w.end)
        .map((w) => ({
          warId: w.id,
          opponentId: w.a === m ? w.b.enclave.id : w.a.enclave.id,
          since: w.start,
        })),
      splinters: splits.map((s) => ({
        splinterId: s.id,
        factionId: s.factionId,
        systemIds: power ? [] : [...s.holdings],
        sectorIds: power ? [...s.holdings] : [],
        since: s.start,
      })),
    };
  }
  return applyOverrides(state, overrides);
}

function applyOverrides(
  timeline: CivilizationState,
  overrides: readonly CivilizationOverride[],
): CivilizationState {
  let state = timeline;
  for (const o of overrides) {
    if (o.enclaveId !== state.enclaveId || state.at < o.from) continue;
    if (o.until !== null && state.at >= o.until) continue;
    const opinions = o.opinions;
    state = {
      ...state,
      strength: o.strength ?? state.strength,
      era: o.era ?? state.era,
      systemIds: o.systemIds ?? state.systemIds,
      sectorIds: o.sectorIds ?? state.sectorIds,
      opinions: opinions
        ? state.opinions.map((x) => ({ ...x, opinion: opinions[x.enclaveId] ?? x.opinion }))
        : state.opinions,
      wars: o.endWars ? [] : state.wars,
    };
    if (o.endWars)
      state = { ...state, opinions: state.opinions.map((x) => ({ ...x, atWar: false })) };
  }
  return state;
}

/** Every Enclave's state at `at`, in Enclave order. */
export function galaxyAt(
  history: SeededHistory,
  at: number,
  overrides: readonly CivilizationOverride[] = [],
): CivilizationState[] {
  return [...history.members.keys()].map((id) => civilizationAt(history, id, at, overrides));
}

/** Dated events with `from <= at < to`, in time order. */
export function historyEvents(history: SeededHistory, from: number, to: number): HistoryEvent[] {
  if (Number.isNaN(from) || !Number.isFinite(to)) {
    throw new RangeError('History events need a finite end.');
  }
  const h = H();
  const E = h.epochYears;
  const start = Math.max(from, history.earliest - E);
  const out: HistoryEvent[] = [];
  const event = (
    kind: HistoryEventKind,
    at: number,
    enclaveIds: string[],
    position: Point,
    extra: Partial<Pick<HistoryEvent, 'warId' | 'winnerId' | 'splinterId' | 'factionId'>> = {},
  ) => {
    if (at < from || at >= to) return;
    out.push({
      kind,
      at,
      enclaveIds,
      warId: extra.warId ?? null,
      winnerId: extra.winnerId ?? null,
      splinterId: extra.splinterId ?? null,
      factionId: extra.factionId ?? null,
      position: { x: position.x, y: position.y },
    });
  };
  const first = Math.floor(start / E) - 1;
  const last = Math.floor(to / E);
  for (const m of history.members.values()) {
    if (m.founding === null) continue;
    const id = m.enclave.id;
    const home = m.placement.homePosition;
    event('founding', m.founding, [id], home);
    for (let k = first; k <= last + 1; k++) {
      const c = collapseAt(history, m, k);
      if (c) {
        event('collapse', c.start, [id], home);
        event('recovery', c.end, [id], home);
      }
    }
    for (let k = first; k <= last; k++) {
      const s = splitIn(history, m, k);
      if (s) {
        event('split', s.start, [id], home, { splinterId: s.id, factionId: s.factionId });
        event('rejoin', s.end, [id], home, { splinterId: s.id, factionId: s.factionId });
      }
      for (const c of m.contacts) {
        const [a, b] = pair(history, id, c);
        if (a !== m) continue;
        const war = warIn(history, a, b, k);
        if (!war) continue;
        const ids = [a.enclave.id, b.enclave.id];
        event('war', war.start, ids, war.position, { warId: war.id });
        event('peace', war.end, ids, war.position, { warId: war.id, winnerId: war.winnerId });
      }
    }
  }
  const order = (e: HistoryEvent) => HISTORY_EVENT_KINDS.indexOf(e.kind);
  return out.sort(
    (x, y) =>
      x.at - y.at || order(x) - order(y) || x.enclaveIds.join().localeCompare(y.enclaveIds.join()),
  );
}

/** Everything that has happened before `before`: history facts for text. */
export function historyFacts(history: SeededHistory, before: number): HistoryEvent[] {
  return historyEvents(history, -Infinity, before);
}

/** Wreckage history has left by `before`: ended wars' battle sites and fallen Enclaves' homes. */
export function wreckageFacts(history: SeededHistory, before: number): WreckageFact[] {
  return historyFacts(history, before).flatMap((e): WreckageFact[] => {
    if (e.kind === 'peace') {
      return [{ kind: 'battle', at: e.at, position: e.position, enclaveIds: e.enclaveIds }];
    }
    if (e.kind === 'collapse') {
      return [{ kind: 'fall', at: e.at, position: e.position, enclaveIds: e.enclaveIds }];
    }
    return [];
  });
}
