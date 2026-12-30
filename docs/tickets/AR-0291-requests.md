# AR-0291 — Requests

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E29 Missions and contracts |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0286](AR-0286-missions-board-model.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md), [0079](../lore/decisions/0079-internal-factions.md) |
| Branch | `feat-ar-0291-requests` |
| PR | |

## Context

Internal factions ask for things tied to their needs.

## Requirements

1. Requests from factions; fulfilling raises their favor; favor obligations from rescues become Requests.
2. Numbers are provisional entries in the tuning module tagged **Q101** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Requests raise favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
