# AR-0169 — Treatments and resistance

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0168](done/AR-0168-disease-and-outbreaks.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md) |
| Canon | [0040](../lore/decisions/0040-food-medicine-logistics.md), [0041](../lore/decisions/0041-disease-and-medicine.md), [0074](../lore/decisions/0074-master-material-list.md) |
| Branch | `feat-ar-0169-treatments-and-resistance` |
| PR | |

## Context

Treatments unlock through research; resistance is permanent and civilization-wide.

## Requirements

1. Treatment research by infection type (until done, only Medpacs work).
2. Supply recipes: Medpacs from common materials; Antivirals, Antibacterials and Antifungals need a biological ingredient.
3. Resistance: five levels per infection type, civilization-wide, permanent.
4. Standing medical orders craft Medpacs when stock runs out.
5. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Research unlocks treatments.
- [ ] Resistance lowers exposure.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
