# AR-0127 — Recovery actions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0126](done/AR-0126-collapse-stages.md) |
| Canon | [0082](../lore/decisions/0082-collapse-and-retirement.md), [0061](../lore/decisions/0061-no-unwinnable-states.md), [0062](../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0127-recovery-actions` |
| PR | |

## Context

During trouble there is always a way out; at least one recovery action is always affordable.

## Requirements

1. **Concessions:** autonomy for holdings or factions, paid in control and output; always affordable.
2. **Amnesty:** pardon rebels; raises rebel and Colonist favor, costs Guard favor.
3. **Relief:** spend food, materials or currency to raise favor with chosen factions.
4. **Abdication:** step down and choose a successor early (successor hook from E23); combined favor resets to Unfriendly; lost holdings stay lost.
5. Each action is a command with a clear preview of its effects; effect sizes tagged Q108.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each action applies its effects.
- [ ] Concessions are affordable in every state.
- [ ] Abdication resets combined favor to Unfriendly.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Successor choice (E23).

## Notes

Show recovery actions wherever trouble is shown.
