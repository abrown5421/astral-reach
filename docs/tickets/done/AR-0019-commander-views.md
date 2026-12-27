# AR-0019 — Commander views

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0008](AR-0008-change-overlay.md), [AR-0009](AR-0009-command-framework.md) |
| Canon | [0005](../../lore/decisions/0005-shared-galaxy-pve.md), [0059](../../lore/decisions/0059-combat.md) (fog of war), [CLAUDE.md](../../../CLAUDE.md) architecture rules 1–3, shared-galaxy rule 2 |
| Branch | `feat-ar-0019-commander-views` |
| PR | [#15](https://github.com/abrown5421/astral-reach/pull/15) |

## Context

Raw galaxy state holds every Commander's private information. The API must only ever send each Commander what they may see; each later epic adds its part of the view.

## Requirements

1. Define `viewFor(state, commanderId, now)` in `packages/sim`: a pure function returning a `CommanderView` (Zod schema in `contract`).
2. Build it from registered **view parts**: each system registers a function that adds its slice (for example the Commander's own departments, or what they know about others). This ticket provides the framework and a minimal part (galaxy info and the Commander's own identity).
3. Anything not explicitly added by a view part is excluded by default.
4. Events returned to a Commander are filtered the same way: only events that concern them or that they could perceive.
5. Views include the time they were computed for.
6. `packages/sim` stays pure.

## Acceptance criteria

- [x] A view contains only registered parts.
- [x] One Commander's view never contains another Commander's private data in tests with two Commanders.
- [x] Event filtering works the same way.

## Test plan

**Automated:**
- Sim tests with two Commanders checking isolation for state and events.

**Manual:**
- None; covered by tests.

## Out of scope

- Fog-of-war detail for specific systems (their epics).

## Notes

Public changes (shared-galaxy rule 2) are visible because view parts include them deliberately, not because state leaks.
