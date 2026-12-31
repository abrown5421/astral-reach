# AR-0150 — Jumps

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | L |
| Depends on | [AR-0149](AR-0149-jump-drive-stages.md), [AR-0148](AR-0148-in-system-travel.md) |
| Canon | [0017](../../lore/decisions/0017-travel-and-jump-drive.md), [0101](../../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0068](../../lore/decisions/0068-logistics.md), [0102](../../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0150-jumps` |
| PR | [#206](https://github.com/abrown5421/astral-reach/pull/206) |

## Context

A jump is a joint task: Telemetry plots, Engineering executes. It takes 1–3 real minutes; its cost is NT-9.

## Requirements

1. A `Jump` command to a known star within range: NT-9 from the jump table (Routes can lower it, E22).
2. Duration **1–3 real minutes** by distance (0101); the drive is busy meanwhile; `CancelJump` before it fires spends nothing.
3. A **jump preview**: NT-9 cost, NT-9 left after, and a clear warning when only residual ore would remain (stranding risk).
4. Arrival: the vessel moves to the destination system; knowledge gains the star and large planets (AR-0132).
5. A risk hook (Route risk, Anchor stabilizer) that is zero with A.R.I. Standard Navigation.
6. All damaged parts must be repaired before the first jump (no partial jumps).
7. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Jumps cost NT-9 and take 1–3 minutes.
- [x] Cancel refunds fully before firing.
- [x] The preview warns about stranding.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Jumps (`packages/sim/src/travel/jump.ts`, `jump-table.ts`; 0017, 0101, 0056 38g, travel.md):

- **`jump`** (a task, started with `start-task {kind: 'jump', params: {systemId}}`): Engineering leads (it executes), Telemetry supports (it plots) (0101). NT-9 at the jump table's price (A.R.I. Standard Navigation, settled 0017), taken when plotted and refunded in full by `cancel-task` before it fires.
- **Time:** 1–3 real minutes, rising with the log of the distance (a 13 ly jump fires in about 1.5 minutes), then the usual duration factors.
- **Refused:** a damaged drive ("every damaged part must be fixed before a jump", 0056 38g); a star beyond the stage's range; its own system; a star Telemetry can't chart yet (it needs the local star chart, milestone 2, or a system already known); a course or jump under way; a drive upgrade running; work at a body.
- **Arrival:** the vessel holds near the new system's stars (no body), and the system counts as visited: its stars and large planets are known (AR-0132). Knowledge and the star chart follow the vessel.
- **Under way:** a jump counts like a course: the vessel orbits nothing, and courses, surveys at bodies and other jumps wait.
- **Preview** (the `travel` view part's new `jumps`): every star within range, nearest first, with its NT-9, what would be left, the risk and why it can't start now. A stranding warning appears when less NT-9 than any jump would be left ("the vessel couldn't jump again until it mines and refines ore (every system has residual ore)"); it warns, never blocks. `jumping` shows the jump under way.
- **Hooks for E22:** a Route can only lower the NT-9 cost; a risk hook is 0 with A.R.I. Standard Navigation.
- Numbers in tuning (the table settled 0017; time Q97).
- Design calls (provisional): the log scale for jump time; the local star chart (or a known system) is needed to plot a jump; jumps under a light-year cost the first row; jumps are blocked mid-survey and mid-upgrade; arrival holds near the stars.

Walk (API, local, `fresh-start`): before milestone 2 the preview listed no jumps; after it, PMG-3906 at 13 ly for 1 kg NT-9 (1.05 kg left, no warning). With the drive still damaged: 403. After the dev repair, the jump took 1 kg and was set to fire in 86 s; a course mid-jump was refused (403 "already under way"); cancelling refunded the NT-9 (2.05 kg). A second jump arrived: an hour later the vessel, the knowledge and the star chart were all in PMG-3906, with 1.05 kg NT-9 left. Postman Travel and Nutrillium (30 requests) passed.
