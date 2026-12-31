# AR-0160 — Recipes and fabrication

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0154](done/AR-0154-materials-catalog.md) |
| Canon | [0038](../lore/decisions/0038-resources-and-materials.md), [0074](../lore/decisions/0074-master-material-list.md) |
| Branch | `feat-ar-0160-recipes-and-fabrication` |
| PR | |

## Context

Raw materials become refined materials and components through recipes.

## Requirements

1. Recipe data: inputs, outputs, department, time, facility requirement.
2. Fabrication task kinds for refining non-NT materials and building components.
3. Recipes for the jump drive repair parts (used by AR-0175, AR-0176).
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Recipes run as tasks.
- [ ] Repair-part recipes exist.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
