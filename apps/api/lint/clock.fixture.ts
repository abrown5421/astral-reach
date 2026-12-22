// AR-0014 lint fixture: every line ending in the marker comment must be reported by the API
// clock rule, and no other line may be. Never imported; ignored by normal lint runs.
declare const performance: { now(): number };

export const reads = [
  Date.now(), // banned
  new Date(), // banned
  Date(), // banned
  performance.now(), // banned
  globalThis.Date.now(), // banned
];

// Converting a timestamp you were given is fine; only reading the clock is banned.
export const allowed = [
  new Date(1_766_000_000_000).toISOString(),
  new Date('2026-12-22T00:00:00Z').getTime(),
  Date.parse('2026-12-22T00:00:00Z'),
  Date.UTC(2026, 11, 22),
];
