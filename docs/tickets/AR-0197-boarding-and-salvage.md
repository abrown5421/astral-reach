# AR-0197 — Boarding and salvage

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E19 The derelict |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0196](AR-0196-ways-in.md), [AR-0187](AR-0187-battle-engine.md), [AR-0174](AR-0174-diagnosis-and-repair-pool.md) |
| Canon | [0057](../lore/decisions/0057-the-arrival-derelict.md), [0056](../lore/decisions/0056-jump-drive-repair.md), [0088](../lore/decisions/0088-repair-pool.md) |
| Branch | `feat-ar-0197-boarding-and-salvage` |
| PR | |

## Context

Boarding resolves through the combat engine; salvage shortens the drive repair.

## Requirements

1. Boarding battles in the combat engine; failure lets the player retry after recovering.
2. Salvage replaces 1–2 damaged parts (usually the hardest), or supplies a working firmware copy for the Drive Control Core; plus loot.
3. Numbers are provisional entries in the tuning module tagged **Q89** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Salvage applies to the drive.
- [ ] Failure allows retry.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
