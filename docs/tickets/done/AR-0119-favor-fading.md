# AR-0119 — Favor fading

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0118](AR-0118-favor-core.md) |
| Canon | [0099](../../lore/decisions/0099-favor-numbers.md) (F1, F2), [0029](../../lore/decisions/0029-favor-system.md), [0080](../../lore/decisions/0080-the-line-of-defection.md), [0002](../../lore/decisions/0002-time-model.md) |
| Branch | `feat-ar-0119-favor-fading` |
| PR | [#175](https://github.com/abrown5421/astral-reach/pull/175) |

## Context

Favor runs on "what have you done for me lately?" It fades toward each holder's rest point.

## Requirements

1. Rest points: Neutral (50) for internal factions and Enclaves; **A.R.I. Friendly (60) before defection**; **no fading for A.R.I. after defection** (locked at Hated).
2. Temporary rest-point modifiers with an end time (used by the purge, AR-0123).
3. Closed-form fading: the current value at any time is computed from the stored value, the time it was set and the rest point (halving distance every 7 game years). Reading favor never needs a timer.
4. Every change first brings the value up to date, then applies the delta and stores the new value and time.
5. Fading toward a rest point is an ambient change but never crosses the rest point.
6. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Fading over 7 days halves the distance to the rest point.
- [x] Results are identical whether computed in one step or many.
- [x] A defected Commander's A.R.I. favor never rises.

## Test plan

**Automated:**
- Sim tests across hours, days and weeks (testing rules).

**Manual:**
- None; covered by tests.

## Out of scope

- Defection itself (E26).

## Notes

Use game time throughout; the ratio lives only in the time module (architecture rule 10).

Built with: Fading (`packages/sim/src/favor/fading.ts`):

- **Rest points** (tuning `favor.restPoints`, settled by 0099): internal factions, Enclaves and NPC factions 50; A.R.I. 60 before defection.
- **Closed form:** `favorValue(record, now)` fades the stored value toward the rest point, halving the distance every 7 game years (`favor.fadeHalfLife`, converted through the time module). It never steps on a timer, so one read equals many. Tests cover hours, days and weeks.
- **Rest shifts** (`shiftRestPoint`): a holder's rest point moves by an amount until an end time (the purge, AR-0123). Fading is computed piece by piece across the end times; ended shifts are dropped the next time the record is brought up to date.
- **Changes start from the faded value:** `applyFavorChanges` brings each record up to date, then applies the delta and the caps, and stores the value with the time of the change.
- **A.R.I. after defection** (`markAriDefected`, for E26): no fading and no gains.
- **Storage:** galaxy state v13, whose favor records may carry `restShifts` and `ariDefected`. The 12 → 13 migration changes nothing, since no record has either yet.
- Fading is ambient but never logged, and it raises no tier event: it happens continuously, and only toward the rest point.

Walk: the local API loaded `fresh-start` and raised the Crew to 90. Skipping 7 days gave the Crew 70, the Loyalists 55 and A.R.I. 67.5; 14 days gave 60, 52.5 and 63.75. The dev clock was reset after, and the Postman Dev actions folder passed.
