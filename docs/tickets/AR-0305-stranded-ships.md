# AR-0305 — Stranded ships

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E31 Distress beacons |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0151](done/AR-0151-stranding-and-residual-ore.md), [AR-0301](AR-0301-beacon-range-and-broadcast.md) |
| Canon | [0086](../lore/decisions/0086-distress-beacons.md), [0022](../lore/decisions/0022-stranding-recovery.md) |
| Branch | `feat-ar-0305-stranded-ships` |
| PR | |

## Context

Stranded ships wait on supply timers.

## Requirements

1. Supply timers, cryostasis extension, abandonment costs.
2. Numbers are provisional entries in the tuning module tagged **Q112** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Timers behave as specified.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
