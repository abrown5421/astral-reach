# AR-0168 — Disease and outbreaks

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0167](done/AR-0167-injuries.md), [AR-0083](done/AR-0083-species-from-physics.md), [AR-0118](done/AR-0118-favor-core.md) |
| Canon | [0041](../lore/decisions/0041-disease-and-medicine.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0078](../lore/decisions/0078-puzzle-layers.md), [0042](../lore/decisions/0042-medical-numbers.md) |
| Branch | `feat-ar-0168-disease-and-outbreaks` |
| PR | |

## Context

Disease reaches the crew and every holding; humans can carry it to Enclaves.

## Requirements

1. Infection types (bacterial, viral, fungal); chance per exposure = base × biochemical similarity × (1 − resistance).
2. Outbreak severity levels and spread; untreated infection outcomes.
3. Threats grow with milestones; matching treatment research unlocks alongside.
4. Offline cap: an outbreak can't rise above Serious while the player is offline (0062 92f).
5. Infecting an Enclave lowers favor with it (AR-0118).
6. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Exposure odds follow the formula.
- [ ] The offline cap holds over a week.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
