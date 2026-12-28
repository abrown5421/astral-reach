# AR-0391 — Insignia revisions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | M |
| Depends on | AR-0387 |
| Canon | [0121](../lore/decisions/0121-insignia-unlocks-and-builder.md), [0120](../lore/decisions/0120-account-menu-and-insignia.md) |
| Branch | `feat-ar-0391-insignia-revisions` |
| PR | — |

## Context

The developer reviewed the first Insignia pass and settled the unlock schedule and a simpler builder (0121).

## Requirements

1. The part catalog follows 0121: 3 starter frames, 3 starter fields and 5 starter symbols; every other part is earned, with its unlock key and how it's earned. The catalog version goes up.
2. Locked parts show as disabled tiles with a lock icon in the top right; how to earn the part is in the tooltip and the accessible name.
3. The builder has Save and Use initials only. The Undo changes button and the leave prompt are removed; leaving drops unsaved changes.
4. The Insignia save limit is 15 an hour.
5. The comet swoops down from left to right, and the wings read as wings.

## Acceptance criteria

- [ ] The builder shows 0121's starter parts open and the rest locked with a corner lock, and saves with Save only.

## Test plan

**Automated:**
- Sim tests for the catalog schedule (starter counts, one part per milestone 2–21, unique unlock keys); builder tests for locked tiles and the removed controls; API tests for the new limit.

**Manual:**
- Gallery and builder screenshots.

## Out of scope

- Granting earned parts (AR-0388).

## Notes
