# AR-0003 — Game time

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | S |
| Depends on | none |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0013](../../lore/decisions/0013-time-scale.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 10 |
| Branch | `feat-ar-0003-game-time` |
| PR | [#4](https://github.com/abrown5421/astral-reach/pull/4) |

## Context

Game rules express durations in game time, and 1 real day = 1 game year. The ratio must live in exactly one constant so nothing else hard-codes it.

## Requirements

1. Define a single constant `GAME_YEARS_PER_REAL_DAY = 1` (365× real time) in `packages/sim`, the only place the ratio appears.
2. Provide a `GameDuration` type and builders (`gameYears`, `gameMonths`, `gameDays`, `gameHours`) and conversions `toRealMs(gameDuration)` and `toGameDuration(realMs)`.
3. Provide a game calendar: given the galaxy's start time and a real timestamp (passed in), return the game date (year, month, day, hour).
4. Provide display helpers that return structured values (not localized strings) for "game time" and "real time remaining", for the UI to format.
5. Real timestamps are integer milliseconds since the epoch, always passed in as arguments.
6. Add a lint rule or test that fails if the literal ratio (365, 86,400,000 paired with it, and similar) appears in sim code outside the constant's module.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] The table in 0013 holds: 1 real minute ≈ 6 game hours, 1 real hour ≈ 15.2 game days, 6 real hours ≈ 3 game months, 1 real day = 1 game year, 1 real week = 7 game years.
- [x] Converting game → real → game returns the original value within 1 ms.
- [x] The calendar gives the right game date for known start times and timestamps.
- [x] The ratio appears only in the constant's module.

## Test plan

**Automated:**
- Unit tests for each row of the 0013 table.
- Round-trip tests.
- Calendar tests across many years.
- The ratio guard test.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Timers (AR-0010).
- UI formatting of dates and durations (E05).

## Notes

Rounding: conversions round to whole milliseconds at the end, never in intermediate steps. Document this so timer end times stay exact.
