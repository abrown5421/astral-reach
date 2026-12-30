# AR-0167 — Injuries

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0101](done/AR-0101-departments-and-starting-part.md) |
| Canon | [0041](../lore/decisions/0041-disease-and-medicine.md), [0040](../lore/decisions/0040-food-medicine-logistics.md) |
| Branch | `feat-ar-0167-injuries` |
| PR | |

## Context

Injuries come from landings, incidents, radiation and combat; Medpacs treat them.

## Requirements

1. An injury model on crew: severity, healing time, untreated worsening, death.
2. Medical treatment tasks using Medpacs; a Bloom field medicine boost (AR-0147).
3. Injured crew don't count toward department crew until healed.
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Injuries heal or worsen as specified.
- [ ] Crew counts reflect injuries.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
