# AR-0135 — Estimates and survey capability

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0134](AR-0134-survey-levels.md), [AR-0113](AR-0113-unlock-registry.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md) (8g), [0100](../../lore/decisions/0100-surveying-details.md) (S3) |
| Branch | `feat-ar-0135-estimates-and-capability` |
| PR | [#191](https://github.com/abrown5421/astral-reach/pull/191) |

## Context

Survey results are estimates with a range; deeper surveys and better capability narrow it.

## Requirements

1. Estimate ranges computed from the true value, survey level and survey capability; the range always contains the truth, and its placement is seeded per Commander and body.
2. Survey capability tiers from milestones (unlock registry, AR-0113) and Science's level.
3. Re-surveying with better capability narrows the stored level's estimate.
4. Estimates are formatted for the view (e.g. "iron, roughly 2,000–6,000 t").
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Ranges always contain the true value.
- [x] Higher level or capability gives a narrower range.
- [x] The same inputs always give the same range.

## Test plan

**Automated:**
- Sim tests, including property tests over many seeds.

**Manual:**
- None; covered by tests.

## Out of scope

- Exact amounts from the puzzle (AR-0139).

## Notes

Never store estimates; recompute them (S1).

Built with: Estimates and survey capability (`packages/sim/src/survey/estimates.ts`):

- **Capability** = the milestone tier (unlock registry) + Science's bonus: 0, 0, 1, 1, 2 tiers at levels 1 to 5 (Q105). Each survey records the capability it was done at.
- **Spread** (high ÷ low): 3 after a detailed survey and 1.25 after a ground survey at tier 1; each tier above keeps 0.75 of the part above 1 (Q105).
- **Placement:** where the truth sits in the range is seeded per Commander, system, body and deposit, and stays put as the range narrows, so a narrower range lies inside a wider one.
- **Rounding** goes outward to two significant figures, so the range always contains the truth.
- **View:** each deposit in `detailed` carries `estimate {low, high, text}` in kilograms, e.g. "roughly 3,100–9,400 kg". Nothing is stored; estimates are recomputed from the seed, level and capability (S1).
- Re-surveying at the same level with better capability narrows the range (the better record wins).
- Design calls: kilograms rather than tonnes (deposits hold tens to thousands of kg); the spreads and the Science bonus above.

Walk (local API, `fresh-start`): a detailed survey of PMG-5228 k gave d1 water ice "roughly 3,100–9,400 kg"; the ground survey narrowed it to "roughly 5,200–6,700 kg", inside the first range.
