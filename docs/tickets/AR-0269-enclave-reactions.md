# AR-0269 — Enclave reactions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md), [AR-0120](done/AR-0120-ripples-and-opinions.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0034](../lore/decisions/0034-opinions-of-commanders.md), [0085](../lore/decisions/0085-uplift.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md) |
| Branch | `feat-ar-0269-enclave-reactions` |
| PR | |

## Context

Enclaves react to Commanders' actions by character.

## Requirements

1. Reactions by archetype and opinion of A.R.I. (supporting A.R.I., uplift, disease, Atrocities, gene use without consent).
2. NPC opinions of each other shift over time.
3. Numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Reactions follow archetype.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
