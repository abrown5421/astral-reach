# AR-0242 — Relationship states

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0241](AR-0241-first-contact.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md) |
| Branch | `feat-ar-0242-relationship-states` |
| PR | |

## Context

Unknown → Contacted → Peace, Treaty, Alliance, Rivalry or War, under one set of rules for everyone.

## Requirements

1. Relationship state per pair of civilizations; transitions by treaty (both accept), Rivalry declaration (forbids attacks), war declaration, peace treaty.
2. The same rules for Enclaves, A.R.I. and Commanders (design rule 7).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Only valid transitions happen.
- [ ] Rivalry forbids attacks.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
