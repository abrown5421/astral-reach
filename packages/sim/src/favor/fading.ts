// Favor fades (AR-0119; 0029 §6, 0099 F1, F2): it runs on "what have you done for me lately?".
// Each holder's favor fades toward its rest point, halving the distance every 7 game years. The
// value is stored with the time it was set, and fading is computed exactly for any later time
// (closed form), so reading favor never needs a timer and lazy catch-up gives the same result over
// any gap (0002).
//
// - Rest points: Neutral for internal factions, Enclaves and NPC factions; Friendly for A.R.I.
//   before defection. After defection A.R.I. favor doesn't fade and never rises (0080).
// - A rest shift moves a holder's rest point for a time (a purge, AR-0123). Fading is computed
//   piece by piece between the times shifts end.
// - Fading only approaches the rest point, never crosses it. It is an ambient change, but it is
//   never logged: it happens continuously.

import { toGameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import type { FavorRecord, RestShift } from './schema.js';
import { clampFavor } from './tiers.js';

/** A holder's base rest point, or null for a record that doesn't fade (A.R.I. after defection). */
function baseRestPoint(record: FavorRecord): number | null {
  const rest = tuning.favor.restPoints.value;
  switch (record.kind) {
    case 'ari':
      return record.ariDefected === true ? null : rest.ariBeforeDefection;
    case 'internal-faction':
      return rest.internalFactions;
    case 'enclave':
      return rest.enclaves;
    case 'npc-faction':
      return tuning.favor.npcFactionRestPoint.value;
  }
}

/** The rest point at time `at` (null: no fading), with the shifts still running then. */
export function restPointAt(record: FavorRecord, at: number): number | null {
  const base = baseRestPoint(record);
  if (base === null) return null;
  const shift = (record.restShifts ?? [])
    .filter((s) => s.until > at)
    .reduce((sum, s) => sum + s.by, 0);
  return clampFavor(base + shift);
}

/** The fraction of the distance to the rest point left after `realMs`. */
function remaining(realMs: number): number {
  const halfLife = tuning.favor.fadeHalfLife.value;
  return Math.pow(0.5, toGameDuration(realMs) / halfLife);
}

/** A record's value at `now`: its stored value faded toward the rest point since it was set. */
export function favorValue(record: FavorRecord, now: number): number {
  if (now <= record.setAt) return record.value;
  const ends = [
    ...new Set((record.restShifts ?? []).map((s) => s.until).filter((t) => t > record.setAt)),
  ]
    .filter((t) => t < now)
    .sort((a, b) => a - b);
  let value = record.value;
  let from = record.setAt;
  for (const to of [...ends, now]) {
    const rest = restPointAt(record, from);
    if (rest !== null) value = rest + (value - rest) * remaining(to - from);
    from = to;
  }
  return clampFavor(value);
}

/**
 * The record brought up to `now`: its faded value, set at `now`, without the shifts that have
 * ended. Every change starts from this.
 */
export function favorRecordAt(record: FavorRecord, now: number): FavorRecord {
  if (now <= record.setAt) return record;
  const running = (record.restShifts ?? []).filter((s) => s.until > now);
  const updated: FavorRecord = { ...record, value: favorValue(record, now), setAt: now };
  if (running.length === 0) delete updated.restShifts;
  else updated.restShifts = running;
  return updated;
}

/** The record with one more rest shift, brought up to `now` first. */
export function withRestShift(record: FavorRecord, shift: RestShift, now: number): FavorRecord {
  const current = favorRecordAt(record, now);
  if (shift.until <= now) return current;
  return { ...current, restShifts: [...(current.restShifts ?? []), shift] };
}
