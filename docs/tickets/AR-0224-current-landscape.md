# AR-0224 — Current landscape

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0079](done/AR-0079-generator-version-1.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0224-current-landscape` |
| PR | |

## Context

Each galaxy has a hidden landscape of fold currents; no route is ever worse than the tables.

## Requirements

1. Generate per galaxy: current strength along paths; in-system transfer windows.
2. A pure cost function for legs that never exceeds the jump and NT-8 tables.
3. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Costs never exceed the tables.
- [ ] Deterministic per seed.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
