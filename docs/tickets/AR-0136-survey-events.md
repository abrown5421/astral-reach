# AR-0136 — Survey events

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0134](done/AR-0134-survey-levels.md), [AR-0078](done/AR-0078-sites.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md) (8h), [0100](../lore/decisions/0100-surveying-details.md) (S9) |
| Branch | `feat-ar-0136-survey-events` |
| PR | |

## Context

Surveys can turn up seeded finds.

## Requirements

1. Seeded finds per body and survey level: anomalies, salvage, signs of the derelict, Ferals attacking a landing party.
2. Each find is an event with a hook: anomaly and salvage sites (AR-0078), Feral fights (E18), injury and disease exposure (E16), derelict signs (E19).
3. Finds happen once per Commander per body and level.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Finds are deterministic per seed.
- [ ] Each fires once.
- [ ] Hooks are called with the right data.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Resolving fights or injuries (their epics).

## Notes

Finds should feel like discoveries: give each a readout line.
