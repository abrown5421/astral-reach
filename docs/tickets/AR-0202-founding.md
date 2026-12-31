# AR-0202 — Founding

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0201](AR-0201-habitability-tiers.md), [AR-0134](done/AR-0134-survey-levels.md), [AR-0112](done/AR-0112-milestone-engine.md) |
| Canon | [0014](../lore/decisions/0014-founding-the-home-world.md), [0020](../lore/decisions/0020-early-founding.md), [0065](../lore/decisions/0065-the-home-world.md), [0066](../lore/decisions/0066-milestones.md), [0011](../lore/decisions/0011-home-world-and-hold-strength.md) |
| Branch | `feat-ar-0202-founding` |
| PR | |

## Context

Founding the home world is the turn from ship to civilization.

## Requirements

1. A `FoundHomeWorld` command on a surveyed, habitable-or-better world (early founding rules, 0020): colony modules, founding time.
2. On founding: Landfall milestone; Farming and Logistics unlock; Colonial Charter offered; the PVP grace period starts; the capital is set.
3. The home world can never be lost (0011).
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Founding unlocks as specified.
- [ ] Invalid worlds are refused.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
