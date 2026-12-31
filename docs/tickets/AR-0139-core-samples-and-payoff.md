# AR-0139 — Core Samples and payoff

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0138](done/AR-0138-scan-point-puzzle.md), [AR-0074](done/AR-0074-deposits.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../lore/decisions/0100-surveying-details.md) (S4), [0073](../lore/decisions/0073-regrowth.md) |
| Branch | `feat-ar-0139-core-samples-and-payoff` |
| PR | |

## Context

The puzzle ends with a Core Sample: a guess checked on the ground.

## Requirements

1. A `TakeCoreSample` command spends one scan point at a plot.
2. On a vein's core: reveals the **exact amount** and marks the **best plot** (extractors there yield more, a hook for E15). On the vein but off the core: "vein edge". Elsewhere: "off vein".
3. Hidden seams and small rare deposits found this way are added to the Commander's knowledge.
4. A **solvability check** in the generator tests: a well-placed set of scans can always locate each covered deposit's core within the minimum budget.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Core Samples report hit, edge or miss correctly.
- [ ] A hit reveals the exact amount and best plot.
- [ ] The solvability check passes across many seeds.

## Test plan

**Automated:**
- Sim tests, including the solvability check.

**Manual:**
- None; covered by tests.

## Out of scope

- Extractor yields (E15).

## Notes

Rule 11: puzzles never gate survival; the baseline is always enough to mine.
