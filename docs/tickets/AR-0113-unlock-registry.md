# AR-0113 — Unlock registry

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0112](done/AR-0112-milestone-engine.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md) (49d), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M3), [0045](../lore/decisions/0045-ship-to-civilization.md), [0054](../lore/decisions/0054-exploring-a-system.md), [0056](../lore/decisions/0056-jump-drive-repair.md) |
| Branch | `feat-ar-0113-unlock-registry` |
| PR | |

## Context

Many systems unlock with milestones: interface stages, department level caps, jump stages, cargo and storage, survey capability, comms range and more.

## Requirements

1. A registry of unlock IDs with `isUnlocked(state, unlockId)`.
2. Cap queries: department level cap (2 at milestone 4, 3 at 7, 4 at 11, 5 at 15), jump stage (2 at 5, 3 at 10, 4 at 15), cargo and storage tier, survey capability tier, comms range, interface stage.
3. Replace the placeholder milestone hook in AR-0107 with the real level cap.
4. The three Translocator Schematic pieces as unlocks; `canBuildTranslocator` is true only with all three (the build itself is E22).
5. A view part listing unlocks so the UI can show what's new.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Every unlock in 0066 and 0098 is registered.
- [ ] Caps change exactly at their milestones.
- [ ] AR-0107 uses the real cap.

## Test plan

**Automated:**
- Sim tests per cap.

**Manual:**
- None; covered by tests.

## Out of scope

- The unlocked features themselves (their epics).

## Notes

Other systems ask the registry; they never compare milestone numbers themselves.
