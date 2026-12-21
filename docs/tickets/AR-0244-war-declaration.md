# AR-0244 — War declaration

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0242](AR-0242-relationship-states.md), [AR-0189](AR-0189-engagements.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0072](../lore/decisions/0072-plunder-and-raids.md) |
| Branch | `feat-ar-0244-war-declaration` |
| PR | |

## Context

Hostile actions need a declaration and a delay; the defender is told at once.

## Requirements

1. Declare war on a contacted civilization; a 24–48 h delay before hostile actions; defender notified; evacuation possible during the delay.
2. Peace by treaty.
3. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] No attack before the delay ends.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
