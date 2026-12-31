# AR-0203 — Waves and population

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E20 Founding and the home world |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0202](AR-0202-founding.md), [AR-0165](done/AR-0165-cryo-and-waking.md), [AR-0121](done/AR-0121-internal-factions.md) |
| Canon | [0065](../lore/decisions/0065-the-home-world.md) |
| Branch | `feat-ar-0203-waves-and-population` |
| PR | |

## Context

Passengers wake in waves; population grows from births, survivors and the embryo bank.

## Requirements

1. Waves limited by housing and food; standing orders never wake a wave food can't cover.
2. Births from spare food, housing, medical care and Colonists' favor (a game-tuned rate); age bands.
3. Embryo bank growth at a cost.
4. Restless-cryo favor cost for people left in cryo long after founding.
5. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Population grows per the factors.
- [ ] Waves respect food.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
