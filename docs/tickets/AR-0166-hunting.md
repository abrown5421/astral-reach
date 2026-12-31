# AR-0166 — Hunting

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0134](done/AR-0134-survey-levels.md) |
| Canon | [0040](../lore/decisions/0040-food-medicine-logistics.md), [0046](../lore/decisions/0046-logistics-timing-and-alien-nutrition.md), [0041](../lore/decisions/0041-disease-and-medicine.md) |
| Branch | `feat-ar-0166-hunting` |
| PR | |

## Context

Hunting gives food and materials, with disease risk and nutrition set by biochemical similarity.

## Requirements

1. Hunting task kinds on surveyed fauna and Ferals: food and materials.
2. Nutrition by biochemical similarity; very alien food can be toxic (poisoning treated as an injury).
3. Science can identify nutrition and toxicity by surveying a species first.
4. Disease exposure per hunt (AR-0168).
5. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Yields and nutrition follow similarity.
- [ ] Unsurveyed meat can poison.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
