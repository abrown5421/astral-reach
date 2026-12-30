# AR-0110 — Milestone definitions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | M |
| Depends on | [AR-0004](AR-0004-tuning-module.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M1, M2, M3), [milestones](../../lore/mechanics/milestones.md) |
| Branch | `feat-ar-0110-milestone-definitions` |
| PR | [#164](https://github.com/abrown5421/astral-reach/pull/164) |

## Context

The 21 milestones, their requirements and unlocks are data that the engine, the unlock registry and the UI all read.

## Requirements

1. A Zod schema for a milestone: number, glossary name, interface stage, core requirement, path requirements (Expansion, Development, Influence; none for 1–5), and unlock IDs.
2. Requirements are expressed as typed criteria over the civilization measures (AR-0111): for example `population >= 12000`, `systemsWithHoldings >= 4`, `structuresWeighted >= 110 and departmentsAtLevel(4) >= 5`, `influencePartners >= 9 and interstellarPowerPartners(minTier) >= 1`.
3. All 21 rows from 0098 M2, with amounts in the tuning module tagged **Q96 (settled, 0098)**: changing them needs a new decision.
4. Unlocks from the ladder in 0066 and 0098, including `translocator-schematic-1/2/3` at 16, 19 and 20.
5. Interface stages: Vessel 1–2, Home System 3–5, Sector 6–16, Galactic 17–21.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] All 21 milestones parse and match 0098.
- [x] Milestones 1–5 have no paths; 6–21 have all three.
- [x] No core requirement uses Influence.

## Test plan

**Automated:**
- Schema and data tests, including a check that no core criterion references Influence.

**Manual:**
- None; covered by tests.

## Out of scope

- Checking criteria (AR-0112).

## Notes

Keep criteria declarative so the panel (AR-0116) can show progress for each one.

Built with: `packages/sim/src/milestones/`. A milestone has:
- a number, an ID (its name in kebab case) and its glossary name;
- its interface stage: Vessel 1–2, Home System 3–5, Sector 6–16, Galactic 17–21;
- a core requirement;
- three path requirements (Expansion, Development, Influence; any 2 of 3), or null for 1–5;
- its unlock keys.

Each requirement is a list of declarative criteria over the civilization measures (AR-0111): yes-or-no flags (`started`, `arrivalSystemMapped`, `homeWorldFounded`, `firstWaveAwake`, `firstHarvest`), counts with `atLeast`, `homeWorldStructures` with a `minMark`, `departmentsAtLevel` with a `level`, and `interstellarPowerPartners` with a `minTier` (null for any Influence Partner, `allied` where 0098 says at Allied). The panel can show progress per criterion.

All 21 amounts from 0098 M2 are in the tuning module (`tuning.milestones`), tagged `settled: '0098'` (Q96). The unlocks follow the ladder of 0066 and 0098 M3, including `translocator-schematic-1/2/3` at 16, 19 and 20. `FAVOR_TIERS` (Hated to Loved, glossary Favor Tier) is added for the Influence criteria.

Design call where canon is silent: "systems with holdings" and "sectors with holdings" count the home system and home sector, so "a holding in another system" (milestone 10) is 2 systems. Holdings themselves don't include the home world (milestone 6's core is "first holding").
