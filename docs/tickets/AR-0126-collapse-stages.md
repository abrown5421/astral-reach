# AR-0126 — Collapse stages

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0121](done/AR-0121-internal-factions.md), [AR-0125](done/AR-0125-offline-favor-floor.md) |
| Canon | [0082](../lore/decisions/0082-collapse-and-retirement.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0029](../lore/decisions/0029-favor-system.md), [factions and favor](../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0126-collapse-stages` |
| PR | |

## Context

Losing your own people is the only way to lose. It is staged, signaled and reversible until the end.

## Requirements

1. Stages by combined favor: **Unrest** at Unfriendly (output penalty, the panel shows who and why), **Rebellion** at Hostile (holdings rebel, farthest from the capital first, through a holdings hook from E21), **Collapse Crisis** at Hated.
2. The **Collapse Crisis** is a timer of about 3 real days (Q108 provisional) with rebels on the home world; a **Final Warning** event opens on the last day.
3. **Game over** only when the Crisis expires with combined favor still Hated **and** at least 1 real day after the Commander has seen the Final Warning (seen = acknowledged in a view). Otherwise the Crisis extends.
4. Climbing back to Hostile closes the Crisis.
5. Warning events at each stage, with recovery actions offered (AR-0127).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Stages follow combined favor.
- [ ] Game over never happens without the Final Warning plus 1 real day.
- [ ] Returning to Hostile closes the Crisis.

## Test plan

**Automated:**
- Sim tests across long gaps.

**Manual:**
- None; covered by tests.

## Out of scope

- Breakaway civilizations (AR-0128).

## Notes

Provisional Crisis numbers are tagged Q108.
