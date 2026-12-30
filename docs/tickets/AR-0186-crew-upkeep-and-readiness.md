# AR-0186 — Crew, upkeep, readiness and Captains

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0181](AR-0181-forces-model.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0089](../lore/decisions/0089-forces-and-battle-log.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0186-crew-upkeep-and-readiness` |
| PR | |

## Context

Forces need crews and upkeep; neglect lowers readiness but never destroys anything while offline.

## Requirements

1. Crew assignment from workers; losses shrink population and cost a little Guard and Crew favor (one-tier rule).
2. Upkeep: NT-8 for in-system moves, NT-9 for jumps, food, maintenance; unpaid upkeep lowers **Force Readiness** and cohesion; nothing is disbanded while offline.
3. Reserve at a shipyard (low upkeep, reactivation time); veterancy raises cohesion.
4. **Command Capacity** from Tactical level and milestones; fleets beyond it fight at reduced cohesion.
5. From milestone 7, named **Captains** with a benefit and a drawback, aging, death in battle, replaced from 3 candidates.
6. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Readiness falls with unpaid upkeep and never disbands offline.
- [ ] Command Capacity applies.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
