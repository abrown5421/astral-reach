# AR-0123 — Factions over time

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | L |
| Depends on | [AR-0121](AR-0121-internal-factions.md), [AR-0124](AR-0124-atrocities.md) |
| Canon | [0079](../../lore/decisions/0079-internal-factions.md) (63e, 63f), [0099](../../lore/decisions/0099-favor-numbers.md) (F5), [0065](../../lore/decisions/0065-the-home-world.md) |
| Branch | `feat-ar-0123-factions-over-time` |
| PR | [#180](https://github.com/abrown5421/astral-reach/pull/180) |

## Context

Prosperity raises everyone; conquered peoples integrate; loyalists go underground after defection.

## Requirements

1. **Prosperity:** +1 favor per game year with every internal faction while needs are met at 80% or more (needs provider from E20 and E21).
2. **Integration:** a conquered people merges into the regular factions after 30 game years at Friendly or better, with an event.
3. **Underground:** after defection, the Loyalists become an underground that shrinks by 3% of its share per game year and keeps sabotage risk. Win over: 14 game years at Friendly or better ends it peacefully. **Suppress:** a policy that halts sabotage and is recorded as tyrannical conduct (hook to E23).
4. **Purge** (only after defection; explicit confirmation after a clear warning): every faction drops one tier (capped), the Remembrance's rest point −15 and the Colonists' −10 for 90 game years, the Guard +3; it is an Atrocity (AR-0124); population falls by the loyalists' share but never below the protected floor (0065); an A.R.I. enforcement surge hook (E26); sabotage ends for good.
5. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Prosperity, integration and the underground behave as specified over long gaps.
- [x] A purge respects the one-tier cap and the protected floor.
- [x] A purge before defection is rejected.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Defection (E26).
- Conduct (E23).

## Notes

The purge must read as a grave choice: confirmation text spells out every cost.

Built with: Factions over time (`packages/sim/src/favor/years.ts`, `underground.ts`):

- **The favor year** (`favor-year` timer): once a game year, only while there is something to track (a conquered people, the underground, or measured needs); conquest and the underground start it with `ensureFavorYear`, and it stops when nothing is left.
  - **Prosperity:** +1 (ambient, reason `prosperity`) with every internal faction while needs are met at 80% or more. Needs come from a `NeedsProvider` (`NO_NEEDS` until E20 and E21, which will start the year for prosperity).
  - **Integration:** a conquered people at Friendly or better for 30 game years merges into the regular factions (`conquered-integrated`). Time at Friendly is counted from the first yearly check that finds it there (`friendlySince`), and restarts below.
  - **Underground:** shrinks by 3% of its share a year (its influence is scaled by the share); 14 game years at Friendly or better wins it over (`underground-won-over`), removing the Loyalists.
- **Defection hook:** `goUnderground` (E26); dev `start-dev-underground` also marks A.R.I. defected.
- **Commands:** `suppress-underground` (halts sabotage: no trouble or severe events from the Loyalists; tyrannical conduct for E23) and `purge-underground` (`confirm: true` needed; otherwise refused with `purgeWarning()`, every cost spelled out). The purge, in one event: every internal faction drops one tier, the Guard excepted (+3); every other holder −20; the Remembrance's rest point −15 and the Colonists' −10 for 90 game years; an Atrocity record; the Loyalists removed and sabotage ended for good; `underground-purged` carries the Loyalists' share and the A.R.I. enforcement surge for E21 and E26. `purgePopulationLoss` keeps the population above the protected floor.
- Galaxy state v16 (identity migration). The favor view shows the underground and the purge time. All values in tuning, settled 0099.

Walk: on the local API, the Postman Departments folder then the new Favor folder: purge before defection refused (403), defection (dev), purge without confirming refused with the warning, suppression, then the confirmed purge (Loyalists gone, Atrocity recorded). The Dev actions folder passed; the dev clock was reset.
