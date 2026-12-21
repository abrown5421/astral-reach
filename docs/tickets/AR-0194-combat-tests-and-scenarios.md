# AR-0194 — Combat tests and scenarios

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0183](AR-0183-rift-emp-and-dampers.md), [AR-0187](AR-0187-battle-engine.md), [AR-0188](AR-0188-battle-events-and-fog.md), [AR-0189](AR-0189-engagements.md), [AR-0190](AR-0190-battle-log.md), [AR-0191](AR-0191-hacking-in-battle.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0089](../lore/decisions/0089-forces-and-battle-log.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0194-combat-tests-and-scenarios` |
| PR | |

## Context

Combat must be deterministic and never trap a player.

## Requirements

1. Seed regression for a reference battle.
2. Displaced units always return.
3. Losing never destroys the vessel or the home world.
4. A `skirmish` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `skirmish`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
