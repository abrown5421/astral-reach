# AR-0110 — Milestone definitions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0004](done/AR-0004-tuning-module.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M1, M2, M3), [milestones](../lore/mechanics/milestones.md) |
| Branch | `feat-ar-0110-milestone-definitions` |
| PR | |

## Context

The 21 milestones, their requirements and unlocks are data that the engine, the unlock registry and the UI all read.

## Requirements

1. A Zod schema for a milestone: number, glossary name, interface stage, core requirement, path requirements (Expansion, Development, Influence; none for 1–5), and unlock IDs.
2. Requirements are expressed as typed criteria over the civilization measures (AR-0111): for example `population >= 12000`, `systemsWithHoldings >= 4`, `structuresWeighted >= 110 and departmentsAtLevel(4) >= 5`, `influencePartners >= 9 and interstellarPowerPartners(minTier) >= 1`.
3. All 21 rows from 0098 M2, with amounts in the tuning module tagged **Q96 (settled, 0098)**: changing them needs a new decision.
4. Unlocks from the ladder in 0066 and 0098, including `translocator-schematic-1/2/3` at 16, 19 and 20.
5. Interface stages: Vessel 1–2, Home System 3–5, Sector 6–16, Galactic 17–21.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] All 21 milestones parse and match 0098.
- [ ] Milestones 1–5 have no paths; 6–21 have all three.
- [ ] No core requirement uses Influence.

## Test plan

**Automated:**
- Schema and data tests, including a check that no core criterion references Influence.

**Manual:**
- None; covered by tests.

## Out of scope

- Checking criteria (AR-0112).

## Notes

Keep criteria declarative so the panel (AR-0116) can show progress for each one.
