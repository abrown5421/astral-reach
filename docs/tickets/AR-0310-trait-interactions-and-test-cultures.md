# AR-0310 — Trait interactions and test cultures

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E32 Genetics |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0309](AR-0309-sequencing.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md), [0063](../lore/decisions/0063-genetics.md) |
| Branch | `feat-ar-0310-trait-interactions-and-test-cultures` |
| PR | |

## Context

Hidden trait interactions make design a puzzle; test cultures read them.

## Requirements

1. Seeded interactions per galaxy; test cultures with readouts (Bloom speeds them); department level sharpens.
2. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Readouts follow interactions.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
