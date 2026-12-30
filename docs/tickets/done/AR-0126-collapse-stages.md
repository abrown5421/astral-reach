# AR-0126 — Collapse stages

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | L |
| Depends on | [AR-0121](AR-0121-internal-factions.md), [AR-0125](AR-0125-offline-favor-floor.md) |
| Canon | [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0029](../../lore/decisions/0029-favor-system.md), [factions and favor](../../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0126-collapse-stages` |
| PR | [#182](https://github.com/abrown5421/astral-reach/pull/182) |

## Context

Losing your own people is the only way to lose. It is staged, signaled and reversible until the end.

## Requirements

1. Stages by combined favor: **Unrest** at Unfriendly (output penalty, the panel shows who and why), **Rebellion** at Hostile (holdings rebel, farthest from the capital first, through a holdings hook from E21), **Collapse Crisis** at Hated.
2. The **Collapse Crisis** is a timer of about 3 real days (Q108 provisional) with rebels on the home world; a **Final Warning** event opens on the last day.
3. **Game over** only when the Crisis expires with combined favor still Hated **and** at least 1 real day after the Commander has seen the Final Warning (seen = acknowledged in a view). Otherwise the Crisis extends.
4. Climbing back to Hostile closes the Crisis.
5. Warning events at each stage, with recovery actions offered (AR-0127).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Stages follow combined favor.
- [x] Game over never happens without the Final Warning plus 1 real day.
- [x] Returning to Hostile closes the Crisis.

## Test plan

**Automated:**
- Sim tests across long gaps.

**Manual:**
- None; covered by tests.

## Out of scope

- Breakaway civilizations (AR-0128).

## Notes

Provisional Crisis numbers are tagged Q108.

Built with: Collapse stages (`packages/sim/src/favor/collapse.ts`):

- **Stages by combined favor:** Unrest at Unfriendly, Rebellion at Hostile, Collapse Crisis at Hated. The stage is re-checked after every favor change (`applyFavorChanges`, a faction emerging, a purge, the favor year) and raises `collapse-stage-changed` with the recovery actions offered (concessions, amnesty, relief, abdication; AR-0127).
- **Unrest:** `unrestModifier(combined)` cuts output by 10% (Q108) for the output systems (E20, E21). **Rebellion:** holdings (E21) read the stage; Breakaways are AR-0128.
- **The Crisis:** 3 real days (Q108), with the `collapse-crisis` timer. The Final Warning (`final-warning`) opens on the last day.
- **Game over** (`civilization-fallen`, `fallenAt`) only when the Crisis expires with combined favor still Hated and at least 1 real day after the warning was seen. Seen = a stored visit (a view read) at or after the warning opened; that visit's time counts as when it was seen, so it is never counted earlier than it happened, and no button can be skipped to avoid it. Otherwise the Crisis extends (`collapse-crisis-extended`): to a day after the visit, or by 1 real day while unseen (Q108).
- **Climbing back to Hostile closes the Crisis** (`collapse-crisis-closed`), whether by action or by fading; the Crisis timer re-checks combined favor when it fires.
- Galaxy state v18 (identity migration). The favor view shows the collapse record. HUD texts for every stage and event.

Walk: on the local API (fresh-start), dev changes drove combined favor to Hated (13.10): three stage events, a Crisis ending in 3 days with the Final Warning a day before. After 2.5 days fading had lifted the people to Hostile and the Crisis closed. The Postman Departments+Favor and Dev actions folders passed. Found: the Postman Views folder's "View" test still expects only the first five view parts (stale since E10).
