# AR-0195 — Derelict state and defenses

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E19 The derelict |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0078](done/AR-0078-sites.md), [AR-0181](AR-0181-forces-model.md) |
| Canon | [0057](../lore/decisions/0057-the-arrival-derelict.md), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) |
| Branch | `feat-ar-0195-derelict-state-and-defenses` |
| PR | |

## Context

Every arrival system holds a derelict exodus ship, still guarded.

## Requirements

1. Seeded cause (mutiny, NT-7 failure, outbreak, Feral boarding); outer defenses (turrets, drones) and internal security (bulkheads, security drones).
2. Its beacon presented as a distress call.
3. Per-Commander derelict state (each start has its own).
4. Numbers are provisional entries in the tuning module tagged **Q89** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Derelicts generate per start.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
