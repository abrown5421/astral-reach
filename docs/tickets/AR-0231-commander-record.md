# AR-0231 — The Commander

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E23 Commander and succession |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md) |
| Canon | [0015](../lore/decisions/0015-succession-of-command.md), [0019](../lore/decisions/0019-commander-death-and-successors.md), [0084](../lore/decisions/0084-succession-details.md) |
| Branch | `feat-ar-0231-commander-record` |
| PR | |

## Context

The Commander is a person: they age, have traits and a health readout.

## Requirements

1. Commander record: name, age, traits, hidden death age; Medical's health band (robust, aging, frail).
2. Numbers are provisional entries in the tuning module tagged **Q110** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Health bands follow age.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
