# AR-0260 — A.R.I. orders and Contracts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E26 A.R.I. |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0259](AR-0259-ari-stance-and-pledge.md), [AR-0287](AR-0287-contract-generation.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md), [0066](../lore/decisions/0066-milestones.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0260-ari-orders-and-contracts` |
| PR | |

## Context

A.R.I. issues orders and Contracts that scale with the Commander's milestone.

## Requirements

1. Orders and Contracts sized by milestone (mundane to dark: eradication, seizing Nutrillium, suppressing rebellion); an NT-5 purchase line.
2. Declining costs a little A.R.I. favor; defectors get none.
3. Numbers are provisional entries in the tuning module tagged **Q106** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Scale follows milestone.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
