// Formatting for the game display widgets (AR-0051). Times come from the sim's helpers (AR-0003);
// the web app never computes the game-time ratio itself.
import {
  gameDurationParts,
  realTimeRemaining,
  toGameDuration,
  type GameDate,
  type GameDuration,
  type RealTimeRemaining,
} from '@astral-reach/sim';

const pad = (n: number) => String(n).padStart(2, '0');

/** Real time left, largest units first: "2d 04h 13m", "4h 13m 05s", "13m 05s", "5s". */
export function formatRealRemaining(remaining: RealTimeRemaining): string {
  const { days, hours, minutes, seconds } = remaining;
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m`;
  if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
  if (minutes > 0) return `${minutes}m ${pad(seconds)}s`;
  return `${seconds}s`;
}

/** The same span in game time, two largest units: "3 years 2 months", "5 days 4 hours". */
export function formatGameSpan(realMs: number): string {
  return formatGameDuration(toGameDuration(realMs));
}

/** A game duration, two largest units, without a round trip through real time: "10 days". */
export function formatGameDuration(duration: GameDuration): string {
  const parts = gameDurationParts(duration);
  const units: [number, string][] = [
    [parts.years, 'year'],
    [parts.months, 'month'],
    [parts.days, 'day'],
    [parts.hours, 'hour'],
    [parts.minutes, 'minute'],
  ];
  const shown = units.filter(([n]) => n > 0).slice(0, 2);
  if (shown.length === 0) return 'under a game minute';
  return shown.map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`).join(' ');
}

/** Real time left from `nowMs` until `endMs`, through the sim. */
export function remainingAt(endMs: number, nowMs: number): RealTimeRemaining {
  return realTimeRemaining(Math.round(endMs), Math.round(nowMs));
}

/** A game date (0104: numbered months, 24-hour days): "Year 3, month 4, day 12, 14:00". */
export function formatGameDate(date: GameDate): string {
  return `Year ${date.year}, month ${date.month}, day ${date.day}, ${pad(date.hour)}:00`;
}

const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/**
 * One rounding rule for every amount: at 100 or more, whole numbers; below that, at most one
 * decimal (trailing zeros dropped). Grouped thousands: "12,480", "37.5", "0.4".
 */
export function formatNumber(value: number): string {
  return Math.abs(value) >= 100 ? WHOLE.format(value) : ONE_DECIMAL.format(value);
}

/** A unit: a symbol that never changes ("kg"), or words with a singular ("Medpac", "Medpacs"). */
export type Unit = string | { readonly one: string; readonly other: string };

export function unitFor(value: number, unit: Unit): string {
  if (typeof unit === 'string') return unit;
  return formatNumber(value) === '1' ? unit.one : unit.other;
}

/** An amount with its unit: "25 kg", "1 Medpac", "1,250 A.R.I. Credits". */
export function formatAmount(value: number, unit: Unit): string {
  return `${formatNumber(value)} ${unitFor(value, unit)}`;
}
