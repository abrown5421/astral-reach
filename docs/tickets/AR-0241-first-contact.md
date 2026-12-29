# AR-0241 — First contact

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0240](AR-0240-traces-and-detection.md), [AR-0089](done/AR-0089-native-names-and-life-text.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0054](../lore/decisions/0054-exploring-a-system.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0099](../lore/decisions/0099-favor-numbers.md) |
| Branch | `feat-ar-0241-first-contact` |
| PR | |

## Context

Communications makes first contact with Enclaves and Commanders.

## Requirements

1. A first contact task (Communications); relationship becomes Contacted; native names are learned; starting Enclave favor applies (0099).
2. Reputation is shown on contact (E23).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Contact reveals native names and sets favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
