# AR-0108 — Departments panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0103](done/AR-0103-queues-and-cancelling.md), [AR-0104](done/AR-0104-duration-formula.md), [AR-0105](done/AR-0105-crew-and-transfers.md), [AR-0106](done/AR-0106-department-heads.md), [AR-0107](done/AR-0107-department-levels.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0045](../lore/decisions/0045-ship-to-civilization.md) (crew stations), [0055](../lore/decisions/0055-department-mechanics.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0108-departments-panel` |
| PR | |

## Context

In the Vessel stage, departments are crew stations: the main way the Commander acts.

## Requirements

1. A Departments panel in the HUD: each department's head (traits shown plainly, or Deputy), crew count, level, slots, running tasks with timers, and queue.
2. Start a task (from task kinds available to that department), queue, reorder, remove and cancel (with a clear note that inputs are refunded and time is lost).
3. Duration breakdown on hover or focus: every factor with its value.
4. Crew transfers with their time.
5. Head vacancy: the three candidates with traits and bios, and a choose button.
6. Level-up: requirements shown with what's missing.
7. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [ ] Every department action works from the panel.
- [ ] The duration breakdown is visible.
- [ ] Vacancies show candidates.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load the busy-vessel scenario, start and queue tasks, transfer crew, skip time, choose a head.

## Out of scope

- Panels for specific systems (their epics).

## Notes

This panel is the player's home early on; keep it fast and uncluttered.
