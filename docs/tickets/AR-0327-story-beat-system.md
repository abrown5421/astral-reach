# AR-0327 — Story beat system

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E34 Story content |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0115](done/AR-0115-milestone-events-and-text.md) |
| Canon | [0025](../lore/decisions/0025-story-spine-and-milestones.md), [0066](../lore/decisions/0066-milestones.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0327-story-beat-system` |
| PR | |

## Context

Story beats come at milestones and events, the same for everyone with personalized text.

## Requirements

1. Beat registry with triggers; placeholder beats until the reveals are written (0101).
2. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Beats fire on triggers.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
