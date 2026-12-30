# AR-0113 — Unlock registry

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | M |
| Depends on | [AR-0112](AR-0112-milestone-engine.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md) (49d), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md) (M3), [0045](../../lore/decisions/0045-ship-to-civilization.md), [0054](../../lore/decisions/0054-exploring-a-system.md), [0056](../../lore/decisions/0056-jump-drive-repair.md) |
| Branch | `feat-ar-0113-unlock-registry` |
| PR | [#167](https://github.com/abrown5421/astral-reach/pull/167) |

## Context

Many systems unlock with milestones: interface stages, department level caps, jump stages, cargo and storage, survey capability, comms range and more.

## Requirements

1. A registry of unlock IDs with `isUnlocked(state, unlockId)`.
2. Cap queries: department level cap (2 at milestone 4, 3 at 7, 4 at 11, 5 at 15), jump stage (2 at 5, 3 at 10, 4 at 15), cargo and storage tier, survey capability tier, comms range, interface stage.
3. Replace the placeholder milestone hook in AR-0107 with the real level cap.
4. The three Translocator Schematic pieces as unlocks; `canBuildTranslocator` is true only with all three (the build itself is E22).
5. A view part listing unlocks so the UI can show what's new.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Every unlock in 0066 and 0098 is registered.
- [x] Caps change exactly at their milestones.
- [x] AR-0107 uses the real cap.

## Test plan

**Automated:**
- Sim tests per cap.

**Manual:**
- None; covered by tests.

## Out of scope

- The unlocked features themselves (their epics).

## Notes

Other systems ask the registry; they never compare milestone numbers themselves.

Built with: `packages/sim/src/milestones/unlocks.ts`. Every unlock on the ladder (0066 49k, 0098 M3) is registered once with the milestone that grants it, plus the survey capability tiers (`survey-capability-2` and up, at milestones 2, 6, 10 and 17: provisional, Q105). `isUnlocked(state, commanderId, id)` and `unlocksOf` answer from the awarded milestones; an unknown ID throws. Cap queries: `departmentLevelCap` (2 at 4, 3 at 7, 4 at 11, 5 at 15), `jumpStage` (2 at 5, 3 at 10, 4 at 15), `cargoTier` (2 at 2), `storageTier` (2 at 4), `surveyCapabilityTier`, `commsRange` (system, nearby systems at 5, sector at 9, galaxy at 17) and `interfaceStage`. `canBuildTranslocator` needs all three schematic pieces (16, 19, 20).

The game rules now cap department levels with `MILESTONE_LEVEL_HOOKS`, in dev and production alike; the old placeholder hooks stay as test stand-ins. The `interface` view part comes from milestones (dev builds add the `grant-dev-unlock` grants on top), and a new `unlocks` part lists each unlock held with its milestone and award time, the caps and `canBuildTranslocator`. The new dev action `grant-dev-milestone` awards every milestone up to a number, with their events, so a cap can be reached in a walk; the Postman Departments folder uses it before raising Science to level 2.

Found while building it: 0098 has milestone 11's Development path need 3 departments at level 4, but level 4 unlocks at milestone 11, so that path can't be met there. Flagged for the developer.

Walk: the local API passed the Postman Departments folder (milestones through Settlement, then Science raised to level 2 and stopped at the next cap) and the Dev actions folder.
