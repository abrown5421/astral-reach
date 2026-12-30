# AR-0286 — Missions board model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E29 Missions and contracts |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md) |
| Branch | `feat-ar-0286-missions-board-model` |
| PR | |

## Context

Four kinds of tasks: Missions, Contracts, Galactic Appeals and Requests.

## Requirements

1. A shared model with Incoming, Active and History, and results (completed, failed, abandoned, declined, expired, over-negotiated).
2. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Results record correctly.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
