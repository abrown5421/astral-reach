# AR-0161 — Refinery and materials UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0155](done/AR-0155-extraction.md), [AR-0158](done/AR-0158-test-batches.md), [AR-0159](done/AR-0159-processes-and-production.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0060](../lore/decisions/0060-refining.md), [0038](../lore/decisions/0038-resources-and-materials.md) |
| Branch | `feat-ar-0161-refinery-and-materials-ui` |
| PR | |

## Context

Players need a refinery board and an inventory.

## Requirements

1. Refinery board: three setting dials, test batch history with spectrum charts, hints, save as Process.
2. Production and fabrication queues.
3. Inventory and cargo screen by category; mining actions from the body panel.
4. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] All refining actions work from the board.
- [ ] Inventory matches the sim.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `refinery-lab`, run test batches, save a Process, produce NT-9.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
