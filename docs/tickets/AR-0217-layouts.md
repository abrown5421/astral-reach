# AR-0217 — Layouts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E21 Colonies and structures |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0214](AR-0214-build-grid-and-zoning.md), [AR-0137](done/AR-0137-artifact-framework.md) |
| Canon | [0069](../lore/decisions/0069-structures-and-colony-building.md) |
| Branch | `feat-ar-0217-layouts` |
| PR | |

## Context

A.R.I. Standard Layout places structures decently; a saved Layout template does better.

## Requirements

1. Standard Layout auto-placement.
2. Layout template artifacts reusable on similar regions.
3. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Templates apply to matching regions.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
