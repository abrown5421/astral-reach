# AR-0237 — Epithets

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0236](AR-0236-conduct-and-reputation.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0081](../lore/decisions/0081-commander-style.md), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0237-epithets` |
| PR | |

## Context

Each Commander earns an Epithet from their record.

## Requirements

1. Seeded epithet from the record at death or retirement; template text; AI later.
2. Numbers are provisional entries in the tuning module tagged **Q107** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Epithets derive from the record.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
