# AR-0115 — Milestone events and text

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | M |
| Depends on | [AR-0112](AR-0112-milestone-engine.md), [AR-0064](AR-0064-template-engine.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md) (49b, 49i), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M4), [0035](../../lore/decisions/0035-ai-characterization.md), [0093](../../lore/decisions/0093-template-text-storage.md) |
| Branch | `feat-ar-0115-milestone-events-and-text` |
| PR | [#169](https://github.com/abrown5421/astral-reach/pull/169) |

## Context

Each milestone has its own moment: writing-layer text and a message from A.R.I. Several at once are shown one after another.

## Requirements

1. A per-Commander **milestone event queue**: awarded but unseen events, in order; a `CloseMilestoneEvent` command removes the first.
2. Text slots for each milestone's event text and A.R.I. message, with templates written to the guide (AR-0067). A.R.I. is always presented as an intergalactic empire (49h).
3. A story-beat hook: a milestone can name a beat ID; beats are filled by E34 (Q11).
4. The Translocator Schematic events (16, 19, 20) name the piece found; milestone 20's says the Translocator can now be built.

## Acceptance criteria

- [x] Several awards queue in order and close one at a time.
- [x] Every milestone renders its templates.
- [x] Beat hooks are present but empty.

## Test plan

**Automated:**
- Sim tests for the queue; template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Story beat content (E34); AI text (E33).

## Notes

The queue is presentation state, but it lives in the sim so every device shows the same order.

Built with: `packages/sim/src/milestones/events.ts`. The queue is the awarded milestones after the first `closed`: each Commander's milestones now record how many events they have closed (galaxy version 11; the migration sets 0, so every award so far waits to be seen, from Expedition on). `close-milestone-event` {number} closes the first open event; it must name that event, so two devices closing at once can't skip one (409 otherwise, 404 when none is open). Closing adds nothing to the event log.

Each event has two short texts in slots of its own (`milestone-event:<commander>.milestone-<n>` and `milestone-ari-message:…`), written from facts about the milestone alone: its name and number, whether it starts an interface stage, which milestone it is, and its Translocator Schematic piece. Templates are in version 5 (new galaxies pin it; older galaxies fall back to it). The event text says what the milestone opens; 16, 19 and 20 name their piece and 20 says the Translocator can now be built. A.R.I.'s message speaks as an empire spanning every galaxy, and what it asks grows with the milestone (49h). The `milestoneEvents` view part lists the open events with their unlocks (with names), piece, story beat and text slots, and both texts arrive inline. Story beats are a hook on every milestone, all empty until E34.

Walk: the local API passed the Postman Departments folder (closing Expedition opens Survey, with its text inline) and Texts folder (Expedition's two texts inline), and the 14-Commander dev galaxy migrated to version 11 with Expedition's event open.
