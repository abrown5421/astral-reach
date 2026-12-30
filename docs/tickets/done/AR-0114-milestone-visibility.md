# AR-0114 — Milestone visibility

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | S |
| Depends on | [AR-0112](AR-0112-milestone-engine.md), [AR-0019](AR-0019-commander-views.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md) (49g), [0059](../../lore/decisions/0059-combat.md) |
| Branch | `feat-ar-0114-milestone-visibility` |
| PR | [#168](https://github.com/abrown5421/astral-reach/pull/168) |

## Context

A Commander's milestone is visible to anyone who has detected them, and "much weaker" in combat means 3 or more milestones below the attacker.

## Requirements

1. A view part exposing another Commander's milestone only if the viewer has detected them (detection provider from E24; none detected until then).
2. A helper `isMuchWeaker(attacker, defender)` with the gap in tuning (Q90, default 3).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Undetected Commanders' milestones never appear in a view.
- [x] The helper matches the gap.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Detection (E24), combat use (E18).

## Notes

This is a view rule: test it against the projection, not just the helper.

Built with: `packages/sim/src/milestones/visibility.ts`. The `knownMilestones` view part lists the current milestone (number and name) of each other Commander the viewer has detected, in ID order. It never lists the viewer, anyone not in the galaxy or anyone without a milestone. Detection is a provider (`DetectionProvider`, filled in by E24); the game rules register `NO_DETECTION`, so no other Commander's milestone appears in any view yet. `milestone-awarded` events already reach only their own Commander. `isMuchWeaker(state, attacker, defender)` is true when the attacker is at least `tuning.milestones.muchWeakerGap` milestones ahead (3, Q90).

Walk: the local API passed the Postman Departments folder, and a view from the 14-Commander dev galaxy listed no other Commander's milestone.
