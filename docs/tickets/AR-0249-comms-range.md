# AR-0249 — Comms range

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0113](done/AR-0113-unlock-registry.md), [AR-0240](AR-0240-traces-and-detection.md) |
| Canon | [0012](../lore/decisions/0012-commander-communication.md), [0066](../lore/decisions/0066-milestones.md), [0103](../lore/decisions/0103-defaults-from-ticket-writing.md) |
| Branch | `feat-ar-0249-comms-range` |
| PR | |

## Context

Who a Commander can talk to depends on comms range, which grows with milestones.

## Requirements

1. Comms range by milestone (nearby systems at 5, sector at 9, galaxy at 17); a reachability check.
2. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Range matches milestones.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
