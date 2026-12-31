# AR-0222 — Cargo and transfers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0154](done/AR-0154-materials-catalog.md), [AR-0210](AR-0210-holdings-and-hold-strength.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0222-cargo-and-transfers` |
| PR | |

## Context

Materials move between the vessel and holdings.

## Requirements

1. Vessel hauling: load and unload at holdings in the same system.
2. Cargo in transit as a state.
3. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Transfers conserve materials.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
