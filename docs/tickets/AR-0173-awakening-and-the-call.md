# AR-0173 — Awakening and the call from Engineering

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md), [AR-0115](done/AR-0115-milestone-events-and-text.md) |
| Canon | [0021](../lore/decisions/0021-opening-arc.md), [0025](../lore/decisions/0025-story-spine-and-milestones.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0037](../lore/decisions/0037-earth-climate-and-location.md) |
| Branch | `feat-ar-0173-awakening-and-the-call` |
| PR | |

## Context

Every expedition opens the same way: waking, the exodus, and Engineering's call that the jump drive is broken.

## Requirements

1. An opening sequence of events for a new Commander: awakening, the exodus framing, the unknown galaxy, the call from Engineering.
2. Text slots and templates for each beat; A.R.I. always framed as an intergalactic empire.
3. Diagnosis becomes available as Engineering's first task.
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] A new Commander sees the opening events in order.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
