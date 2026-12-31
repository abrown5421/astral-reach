# AR-0155 — Extraction

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0154](done/AR-0154-materials-catalog.md), [AR-0134](done/AR-0134-survey-levels.md) |
| Canon | [0038](../lore/decisions/0038-resources-and-materials.md), [0073](../lore/decisions/0073-regrowth.md), [0078](../lore/decisions/0078-puzzle-layers.md), [0100](../lore/decisions/0100-surveying-details.md) |
| Branch | `feat-ar-0155-extraction` |
| PR | |

## Context

Mining takes ore from deposits. Anyone can mine anywhere.

## Requirements

1. Mining task kinds (from the vessel early; extractors arrive with structures, E21) on known deposits.
2. Yield from grade, the accessible face, the best-plot bonus from a Core Sample (AR-0139), department level and an optional Flash blasting charge (AR-0147).
3. Shared deposits: other Commanders' mining draws from the same face (a stored change).
4. Extraction policy: sustainable or strip (feeds regrowth, AR-0156).
5. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Yields follow the factors.
- [ ] Shared deposits deplete for everyone.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
