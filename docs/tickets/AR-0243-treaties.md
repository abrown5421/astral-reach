# AR-0243 — Treaties

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0242](AR-0242-relationship-states.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0082](../lore/decisions/0082-collapse-and-retirement.md) |
| Branch | `feat-ar-0243-treaties` |
| PR | |

## Context

Treaties are picked from a set list.

## Requirements

1. Treaty kinds: non-aggression, chart sharing, trade, mutual defense, alliance, peace, Reintegration.
2. Offer, accept, decline; breaking a treaty costs favor with the partner and its friends.
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Treaties need both sides.
- [ ] Breaking costs favor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
