# AR-0135 — Estimates and survey capability

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0134](done/AR-0134-survey-levels.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md) (8g), [0100](../lore/decisions/0100-surveying-details.md) (S3) |
| Branch | `feat-ar-0135-estimates-and-capability` |
| PR | |

## Context

Survey results are estimates with a range; deeper surveys and better capability narrow it.

## Requirements

1. Estimate ranges computed from the true value, survey level and survey capability; the range always contains the truth, and its placement is seeded per Commander and body.
2. Survey capability tiers from milestones (unlock registry, AR-0113) and Science's level.
3. Re-surveying with better capability narrows the stored level's estimate.
4. Estimates are formatted for the view (e.g. "iron, roughly 2,000–6,000 t").
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Ranges always contain the true value.
- [ ] Higher level or capability gives a narrower range.
- [ ] The same inputs always give the same range.

## Test plan

**Automated:**
- Sim tests, including property tests over many seeds.

**Manual:**
- None; covered by tests.

## Out of scope

- Exact amounts from the puzzle (AR-0139).

## Notes

Never store estimates; recompute them (S1).
