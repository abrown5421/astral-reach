# AR-0388 — Earned Insignia parts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | M |
| Depends on | AR-0391, [AR-0112](done/AR-0112-milestone-engine.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0120](../lore/decisions/0120-account-menu-and-insignia.md), [0121](../lore/decisions/0121-insignia-unlocks-and-builder.md), [0066](../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0388-earned-insignia-parts` |
| PR | — |

## Context

Some Insignia parts are earned through play (0120). They belong to the account for good, whichever galaxy earned them.

## Requirements

1. Earned parts list their unlock keys in the catalog; reaching a milestone (or another listed achievement) in any galaxy adds the key to the account's Insignia unlocks, in the same request.
2. The earned parts and their unlocks follow [0121](../lore/decisions/0121-insignia-unlocks-and-builder.md): one part per milestone 2–21, reached by any of the account's Commanders, and Helix for a first succession (that grant can follow succession, AR-0234).
3. The HUD announces a newly earned part once, like panel unlocks.
4. Insignia unlocks never affect any rule (shared-galaxy rule 6).

## Acceptance criteria

- [ ] Reaching a milestone in a scenario unlocks its parts on the account, and the builder shows them unlocked.

## Test plan

**Automated:**
- Sim and API tests: unlocks granted once, kept after leaving the galaxy, never read by a rule.

**Manual:**
- Scenario walk: reach a milestone, see the announcement, use the part in the builder.

## Out of scope

- Store parts (wait on Q109).

## Notes


