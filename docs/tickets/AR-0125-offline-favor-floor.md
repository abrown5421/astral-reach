# AR-0125 — Offline favor floor

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0118](done/AR-0118-favor-core.md), [AR-0096](done/AR-0096-activity-tracking.md) |
| Canon | [0049](../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0099](../lore/decisions/0099-favor-numbers.md) (F4, F5) |
| Branch | `feat-ar-0125-offline-favor-floor` |
| PR | |

## Context

A long absence can't cause collapse by itself. Absence-driven favor losses stop short of trouble that can end the game until the player is back and can respond.

## Requirements

1. Use the source tag: **ambient** losses (timers, needs, events, standing orders) are floored; **deliberate** ones (the Commander's own commands) are not.
2. **Floors:** ambient losses can't take combined favor below 28.57 or any single faction below 14.29.
3. **When it applies:** while the Commander is away and until they have been back for 12 real hours, using activity tracking (AR-0096) and the time module for real-hour conversion.
4. A small "held back while you were away" note for the while-you-were-away report (AR-0098).
5. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] A week offline with ambient losses never goes below the floors.
- [ ] Deliberate losses still apply.
- [ ] The floor lifts 12 real hours after return.

## Test plan

**Automated:**
- Sim tests across days and weeks.

**Manual:**
- None; covered by tests.

## Out of scope

- Other offline safeguards (E16).

## Notes

This is a solvability rule (design rule 11); cover it in AR-0131 too.
