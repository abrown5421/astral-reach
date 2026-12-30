# AR-0129 — Retire Command

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0128](done/AR-0128-breakaways-and-successor-states.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0082](../lore/decisions/0082-collapse-and-retirement.md), [0079](../lore/decisions/0079-internal-factions.md) |
| Branch | `feat-ar-0129-retire-command` |
| PR | |

## Context

A player can end a civilization voluntarily. It becomes an Heir State shaped by the internal faction that inherits it.

## Requirements

1. A `RetireCommand` command with a clear warning and a typed confirmation.
2. The inheriting faction is picked with a seed weighted by influence and favor.
3. The civilization becomes an **Heir State**, an NPC civilization whose character follows the faction (the Remembrance: peaceful; the Guard: military regime; the Exchange: trading empire; and so on).
4. Text types for the Heir State and its story (templates per AR-0067); Chronicle entry; restart as in AR-0128.

## Acceptance criteria

- [ ] Retiring creates an Heir State from the right faction distribution.
- [ ] The Chronicle records it.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- AI-written endings (E33, E34).

## Notes

Retirement isn't failure; text should treat it as a legacy.
