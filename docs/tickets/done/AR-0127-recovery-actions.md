# AR-0127 — Recovery actions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0126](AR-0126-collapse-stages.md) |
| Canon | [0082](../../lore/decisions/0082-collapse-and-retirement.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0127-recovery-actions` |
| PR | [#183](https://github.com/abrown5421/astral-reach/pull/183) |

## Context

During trouble there is always a way out; at least one recovery action is always affordable.

## Requirements

1. **Concessions:** autonomy for holdings or factions, paid in control and output; always affordable.
2. **Amnesty:** pardon rebels; raises rebel and Colonist favor, costs Guard favor.
3. **Relief:** spend food, materials or currency to raise favor with chosen factions.
4. **Abdication:** step down and choose a successor early (successor hook from E23); combined favor resets to Unfriendly; lost holdings stay lost.
5. Each action is a command with a clear preview of its effects; effect sizes tagged Q108.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Each action applies its effects.
- [x] Concessions are affordable in every state.
- [x] Abdication resets combined favor to Unfriendly.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Successor choice (E23).

## Notes

Show recovery actions wherever trouble is shown.

Built with: Recovery actions (`packages/sim/src/favor/recovery.ts`), each a command through the favor change API (caps and collapse stage included), refused once the civilization has fallen:

- **`grant-concessions`** `{ holderId }`: autonomy for a faction at Unfriendly or worse: +15 favor; 5% output for 10 game years while in force (`concessionModifier`, for E20 and E21; holdings read `activeConcessions` for control). No materials, so always affordable. One at a time per faction.
- **`grant-amnesty`**: at Rebellion or in a Crisis: +15 for every faction at Hostile or worse and for the Colonists, −10 Guard. Once a game year.
- **`send-relief`** `{ holderIds, input: { kind, id }, amount }`: hands out task-system inputs (materials, food, …) at 0.1 favor a unit shared by the chosen factions, at most +15 each. The game has no inputs until E15 and E21, so it is refused until then.
- **`abdicate`** `{ confirm }`: only in a Collapse Crisis; without `confirm: true` it is refused with a warning. Every faction below Unfriendly is raised to it, which ends the Crisis; `commander-abdicated` carries the successor choice for E23.
- **Preview:** the favor view's `recovery` lists the actions open while there is trouble, each with its effects after the caps (relief: per unit). All numbers Q108.
- Galaxy state v19 (identity migration). HUD texts; Postman Favor folder requests.

Walk: on the local API (fresh-start), with combined favor driven to Hated the view offered concessions (Crew, Loyalists), amnesty, relief and abdication. Relief was refused (nothing to give yet); abdication without confirming gave the warning; confirmed, it ended the Crisis (combined 38.58, Unrest). In a second run, one concession to the Crew alone lifted the people out of the Crisis. The Postman Departments+Favor and Dev actions folders passed.
