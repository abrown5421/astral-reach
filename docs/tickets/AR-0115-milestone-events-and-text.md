# AR-0115 — Milestone events and text

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0112](done/AR-0112-milestone-engine.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md) (49b, 49i), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M4), [0035](../lore/decisions/0035-ai-characterization.md), [0093](../lore/decisions/0093-template-text-storage.md) |
| Branch | `feat-ar-0115-milestone-events-and-text` |
| PR | |

## Context

Each milestone has its own moment: writing-layer text and a message from A.R.I. Several at once are shown one after another.

## Requirements

1. A per-Commander **milestone event queue**: awarded but unseen events, in order; a `CloseMilestoneEvent` command removes the first.
2. Text slots for each milestone's event text and A.R.I. message, with templates written to the guide (AR-0067). A.R.I. is always presented as an intergalactic empire (49h).
3. A story-beat hook: a milestone can name a beat ID; beats are filled by E34 (Q11).
4. The Translocator Schematic events (16, 19, 20) name the piece found; milestone 20's says the Translocator can now be built.

## Acceptance criteria

- [ ] Several awards queue in order and close one at a time.
- [ ] Every milestone renders its templates.
- [ ] Beat hooks are present but empty.

## Test plan

**Automated:**
- Sim tests for the queue; template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Story beat content (E34); AI text (E33).

## Notes

The queue is presentation state, but it lives in the sim so every device shows the same order.
