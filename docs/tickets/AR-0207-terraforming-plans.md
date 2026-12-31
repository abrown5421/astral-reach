# AR-0207 — Terraforming plans and projections

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0206](AR-0206-terraforming-model.md), [AR-0137](done/AR-0137-artifact-framework.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md) |
| Branch | `feat-ar-0207-terraforming-plans` |
| PR | |

## Context

The player builds a plan; Science projects it; each step's result narrows the hidden values.

## Requirements

1. Terraforming Plan: one-factor projects with levers and intensity; a projection with uncertainty bands.
2. Committed steps (days to weeks) return actual outcomes.
3. A.R.I. Standard Program baseline; plans saved per world only.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Projections narrow with results.
- [ ] The Standard Program never runs away.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
