# AR-0223 — Haulers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0222](AR-0222-cargo-and-transfers.md), [AR-0212](AR-0212-construction.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0223-haulers` |
| PR | |

## Context

From Landfall, haulers make one-off runs in the home system.

## Requirements

1. Build haulers at the home world; one-off runs; capacity; the shipyard later builds larger ones.
2. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Hauler runs deliver.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
