# AR-0175 — Core part repairs

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0174](AR-0174-diagnosis-and-repair-pool.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md), [AR-0134](done/AR-0134-survey-levels.md) |
| Canon | [0056](../lore/decisions/0056-jump-drive-repair.md) |
| Branch | `feat-ar-0175-core-repairs` |
| PR | |

## Context

The four original parts each teach a core activity.

## Requirements

1. Containment chamber: fill with starting NT-9 (faster) or freshly refined NT-9.
2. Navigation calibration: orbital scans of every major body.
3. Structural frame: steel and aluminum, mined, refined and built.
4. Power coupling: copper and silicon components plus an Engineering project.
5. Story beat hooks per part.
6. Numbers are provisional entries in the tuning module tagged **Q114** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each part completes from its activity.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
