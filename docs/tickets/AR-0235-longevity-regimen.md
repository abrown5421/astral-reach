# AR-0235 — Longevity Regimen

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0231](AR-0231-commander-record.md), [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0084](../lore/decisions/0084-succession-details.md) |
| Branch | `feat-ar-0235-longevity-regimen` |
| PR | |

## Context

An optional NT-7 regimen extends the Commander's life, never past 150.

## Requirements

1. Regimen command; NT-7 per game year; pushes the hidden death age; cap 150.
2. Numbers are provisional entries in the tuning module tagged **Q110** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] The cap holds.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
