# AR-0119 — Favor fading

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0099](../lore/decisions/0099-favor-numbers.md) (F1, F2), [0029](../lore/decisions/0029-favor-system.md), [0080](../lore/decisions/0080-the-line-of-defection.md), [0002](../lore/decisions/0002-time-model.md) |
| Branch | `feat-ar-0119-favor-fading` |
| PR | |

## Context

Favor runs on "what have you done for me lately?" It fades toward each holder's rest point.

## Requirements

1. Rest points: Neutral (50) for internal factions and Enclaves; **A.R.I. Friendly (60) before defection**; **no fading for A.R.I. after defection** (locked at Hated).
2. Temporary rest-point modifiers with an end time (used by the purge, AR-0123).
3. Closed-form fading: the current value at any time is computed from the stored value, the time it was set and the rest point (halving distance every 7 game years). Reading favor never needs a timer.
4. Every change first brings the value up to date, then applies the delta and stores the new value and time.
5. Fading toward a rest point is an ambient change but never crosses the rest point.
6. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Fading over 7 days halves the distance to the rest point.
- [ ] Results are identical whether computed in one step or many.
- [ ] A defected Commander's A.R.I. favor never rises.

## Test plan

**Automated:**
- Sim tests across hours, days and weeks (testing rules).

**Manual:**
- None; covered by tests.

## Out of scope

- Defection itself (E26).

## Notes

Use game time throughout; the ratio lives only in the time module (architecture rule 10).
