# AR-0179 — Opening arc UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0174](AR-0174-diagnosis-and-repair-pool.md), [AR-0175](AR-0175-core-repairs.md), [AR-0176](AR-0176-pool-repairs.md), [AR-0178](AR-0178-drive-control-core-and-first-jump.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0021](../lore/decisions/0021-opening-arc.md), [0056](../lore/decisions/0056-jump-drive-repair.md) |
| Branch | `feat-ar-0179-opening-arc-ui` |
| PR | |

## Context

The repair needs its own board.

## Requirements

1. Repair board: damaged parts, severities, dependencies, progress, next steps.
2. Opening events presented in order.
3. Hacking board for the puzzle (reused later).
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] The arc can be played from the board.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `fresh-start`, diagnose, repair a part, skip time.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
