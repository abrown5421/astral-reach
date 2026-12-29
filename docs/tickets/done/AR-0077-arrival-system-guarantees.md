# AR-0077 — Arrival system guarantees

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0076](AR-0076-starting-regions.md) |
| Canon | [0017](../../lore/decisions/0017-travel-and-jump-drive.md), [0022](../../lore/decisions/0022-stranding-recovery.md), [0014](../../lore/decisions/0014-founding-the-home-world.md), [0056](../../lore/decisions/0056-jump-drive-repair.md) (38i), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0065](../../lore/decisions/0065-the-home-world.md) (10c), [0074](../../lore/decisions/0074-master-material-list.md), [0088](../../lore/decisions/0088-repair-pool.md) (87d), [CLAUDE.md](../../../CLAUDE.md) shared-galaxy rule 9 |
| Branch | `feat-ar-0077-arrival-system-guarantees` |
| PR | [#115](https://github.com/abrown5421/astral-reach/pull/115) |

## Context

No dead-end starts: every arrival system guarantees what's needed to repair the jump drive and restock NT-8, and the starting region guarantees somewhere to go and somewhere to live (design rule 9).

## Requirements

1. Every arrival system holds reachable deposits of: **water ice** (0088), **bauxite** and **copper ore** (0074), iron ore and silica sand (the structural frame and power coupling), and anything else the 7-part repair pool needs, in amounts that cover the worst-case repair.
2. Enough **Nutrillium ore** for the crude A.R.I. NT-9 protocol to fill the containment chamber and cover the guarantees, sized for the worst case (0062: residual-grade ore through the crude protocol), plus NT-8 restock.
3. At least **one other system within 15 ly** (0056 38i).
4. A **Habitable-or-better** home world candidate within 15 ly in the starting region (0065 10c, 0056 38i).
5. Food guarantee inputs (huntable life or not) are left to E08 and E16; this ticket only reserves what they need.
6. If the seeded result falls short, **top up deterministically** (add or enlarge a deposit on a suitable body, or move to the next candidate arrival system) so the guarantee always holds without breaking physics.
7. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
8. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Every arrival system in every tested seed meets each guarantee.
- [x] Top-ups are deterministic and physically plausible.
- [x] The guarantees are expressed as checkable functions reused by AR-0080.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Guarantee checks over many seeds (the full sweep is AR-0080).

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Choosing the damaged parts (E17).
- The derelict's contents (E19).

## Notes

Write each guarantee as a named function so the solvability suite (E35) can reuse them.

Built with: Built the arrival guarantees (`space/arrival.ts`). `arrivalDeposits` generates an arrival system's deposits and tops up every guaranteed material to its floor (`arrivalFloors`, Q115: water ice 2,000 kg, bauxite 1,000, copper ore 500, iron ore 2,000, silica sand 1,000, regolith 1,000, Nutrillium ore 1,500 for the worst case of residual-grade ore through the crude protocol). A shortfall grows the largest reachable deposit; with none, a deposit is added at the first place (nearest body first, then regions in order) whose physics rule allows the material, so top-ups never break physics. Each change is listed as a `TopUp`. A system where no place allows a guaranteed material is refused, and `arrivalGuarantees` is now the default acceptance check of `generateStartingRegions`, so the region tries its next candidate. `arrivalShortfalls` re-checks the floors for AR-0080. The stage-one guarantees (another system and a Habitable-or-better candidate within 15 ly) stay in AR-0076's checks. Over 8 galaxies (200 arrivals) the farthest arrival system was 471 ly from its center; top-ups mostly add copper ore (77) or grow Nutrillium ore (57). Food inputs are left to E08 and E16.
