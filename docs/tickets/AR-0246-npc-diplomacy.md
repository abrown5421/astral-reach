# AR-0246 — NPC diplomacy

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0242](AR-0242-relationship-states.md), [AR-0120](done/AR-0120-ripples-and-opinions.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0033](../lore/decisions/0033-favor-holders-and-internal-factions.md), [0005](../lore/decisions/0005-shared-galaxy-pve.md) |
| Branch | `feat-ar-0246-npc-diplomacy` |
| PR | |

## Context

Enclaves and A.R.I. decide on treaties and wars by the same rules, from favor and character.

## Requirements

1. Accept or decline offers by favor tier and archetype; NPC-initiated offers and declarations.
2. Favor tiers gate treaties (higher) and embargoes, refused contact, raids and war (lower).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] NPC choices follow favor and archetype deterministically.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
