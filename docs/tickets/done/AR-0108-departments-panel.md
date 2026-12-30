# AR-0108 — Departments panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | L |
| Depends on | [AR-0103](AR-0103-queues-and-cancelling.md), [AR-0104](AR-0104-duration-formula.md), [AR-0105](AR-0105-crew-and-transfers.md), [AR-0106](AR-0106-department-heads.md), [AR-0107](AR-0107-department-levels.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0045](../../lore/decisions/0045-ship-to-civilization.md) (crew stations), [0055](../../lore/decisions/0055-department-mechanics.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0108-departments-panel` |
| PR | [#162](https://github.com/abrown5421/astral-reach/pull/162) |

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

- [x] Every department action works from the panel.
- [x] The duration breakdown is visible.
- [x] Vacancies show candidates.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load the busy-vessel scenario, start and queue tasks, transfer crew, skip time, choose a head.

## Out of scope

- Panels for specific systems (their epics).

## Notes

This panel is the player's home early on; keep it fast and uncluttered.

Built with: `apps/web/src/departments/DepartmentsPanel.tsx`: the Departments panel (Vessel stage, a starting panel). It has a Crew section with crew in departments and in transfer, each transfer with its arrival timer, and a From, To, Crew transfer form. Each open department has a card with its head (the trait in plain words, "Daring: better results, but more mishaps", the age and a Read bio button, or "A Deputy (no benefit, no drawback)"), its crew, and its task slots in use. While a Deputy runs a department, its three candidates show with their traits, bios and a Choose button. Running tasks show with their timers, a joint partner, a Factors button whose tooltip lists the base time, every factor and the duration on hover or keyboard focus, and Cancel, which asks first ("Its inputs come back in full. The time it has already run is lost."). The queue has Up, Down and Remove. A Start or Queue form lists the department's task kinds, and says when the queue is full. The level section gives the cap, the quality, the next level's base time and inputs, "Not yet: <why>", and Raise to level N. Locked departments are listed as "Not open yet". The Overview card says "N tasks running, M queued · X crew" and flags each head vacancy. A refused command shows its message next to the control that sent it. Bios load from `GET /galaxies/:id/texts/head-bio:<id>` (`texts-api.ts`). The department events (tasks, transfers, heads, levels) have feed text. The sim's task events now carry the task kind's `name`. Two fixes were found while testing: a game duration is now formatted without a round trip through real time (`formatGameDuration`: 10 days had shown as 9 days 23 hours), and the Factors button has an accessible name ("Factors of <task>"). Walk: a Playwright spec (`departments.spec.ts`) opens the panel from the Overview on fresh-start, starts a Science drill, sees its timer, feed line and factors tooltip, skips an hour and sees it done. Component tests cover every other action. The busy-vessel walk comes with AR-0109.
