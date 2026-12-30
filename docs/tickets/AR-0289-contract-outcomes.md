# AR-0289 — Contract outcomes

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E29 Missions and contracts |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0288](AR-0288-rewards-and-counter-offers.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md) |
| Branch | `feat-ar-0289-contract-outcomes` |
| PR | |

## Context

Completing, failing and declining have consequences.

## Requirements

1. Deadlines; completion rewards and favor; failure and decline costs.
2. Numbers are provisional entries in the tuning module tagged **Q101** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Outcomes apply.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
