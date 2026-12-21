# AR-0288 — Rewards and counter-offers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E29 Missions and contracts |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0287](AR-0287-contract-generation.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md) |
| Branch | `feat-ar-0288-rewards-and-counter-offers` |
| PR | |

## Context

Each Contract offers reward packages, and a counter is always possible.

## Requirements

1. Packages from a pool mapped onto the faction's goods; counters with an acceptance curve and overreach.
2. Numbers are provisional entries in the tuning module tagged **Q101** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Counters resolve by the curve.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
