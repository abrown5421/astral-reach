# AR-0128 — Breakaways and Successor States

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0126](done/AR-0126-collapse-stages.md) |
| Canon | [0082](../lore/decisions/0082-collapse-and-retirement.md), [0030](../lore/decisions/0030-living-npc-factions.md), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) |
| Branch | `feat-ar-0128-breakaways-and-successor-states` |
| PR | |

## Context

Rebel holdings become a living NPC civilization; a civilization that collapses becomes a Successor State that lives on as a neighbor.

## Requirements

1. **Breakaway:** rebelling holdings leave the Commander and form an NPC civilization, Hostile at first, with a seeded identity and a favor record; a **Reintegration** treaty hook (E24) and conquest can bring them back.
2. **Game over:** the civilization becomes a **Successor State** (rebels rebrand it) and lives on as an NPC civilization; its fall enters the galaxy's history.
3. The Commander's account gets a **Chronicle** entry, and can start again in an enrolling galaxy (AR-0091, AR-0092); nothing that gives an advantage carries over.
4. Text types for the Breakaway and Successor State names and history entries (templates per AR-0067).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Breakaways and Successor States appear as NPC civilizations.
- [ ] The Chronicle records the fall.
- [ ] A restart carries nothing that gives an advantage.

## Test plan

**Automated:**
- Sim and API tests.

**Manual:**
- None; covered by tests.

## Out of scope

- NPC behavior (E27).

## Notes

Successor States are public: other Commanders meet them as neighbors.
