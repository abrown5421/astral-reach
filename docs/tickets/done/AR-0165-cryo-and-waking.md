# AR-0165 — Cryostasis and waking

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0164](AR-0164-food.md), [AR-0146](AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0049](../../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0065](../../lore/decisions/0065-the-home-world.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0165-cryo-and-waking` |
| PR | [#223](https://github.com/abrown5421/astral-reach/pull/223) |

## Context

NT-7 keeps passengers in cryo. When it runs out, they must be woken.

## Requirements

1. NT-7 consumption for passengers in cryo.
2. Waking in groups by command; standing orders never wake passengers food can't cover (0062 92e).
3. When NT-7 runs out, passengers wake in groups automatically.
4. Returning woken passengers to cryo when NT-7 allows.
5. Restless-cryo favor cost after founding (hook, E20).
6. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] NT-7 runs out on schedule.
- [x] Standing orders never wake into starvation.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/cryo.ts`; state v34 adds the passengers (in cryo, awake, the standing wake order).

- **Upkeep** (0049): a `cryo-upkeep` timer each game month takes a month of NT-7 for everyone asleep (0.01 kg a passenger a game year, Q95), paid in advance from arrival.
- **Running out:** when a month can't be paid, passengers wake in groups of 50 until what's left covers the rest; with no NT-7 at all, everyone wakes. Woken passengers eat (they count in the food headcount) and starve first.
- **Waking by command** (`wake-passengers`), **returning to cryo** (`return-to-cryo`, only with a month of NT-7 for them), and the **standing wake order** (`set-wake-order`, a number a game month). The order wakes a group only when food covers everyone awake for a game year; otherwise it holds and says so (0062 92e).
- **Restless cryo** (0065): after founding, each month of upkeep costs a little ambient favor. Founding is a hook (E20); until then it never fires.
- **Manifest view:** gains the passengers (asleep, awake, wake order, NT-7 a month, next upkeep, when NT-7 runs out).
- The new timer shifts timer IDs, so `absent-commander`'s heads leave differently and `fresh-start` lists the upkeep timer; tests about other systems strip it with the food timers.

Walk (API, local, `fresh-start`): at arrival 2,500 asleep, NT-7 for 7.33 real days, food for 11.03. Waking 100 cut food to 5.22 days and stretched NT-7 to 7.67; returning 40 moved both back. Waking more than were asleep was refused. With a wake order of 50, a 1-day skip (12 game months) woke 50 for ten months, then held twice when food could no longer cover a year.
