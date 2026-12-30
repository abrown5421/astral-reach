# AR-0112 — Milestone engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | L |
| Depends on | [AR-0110](AR-0110-milestone-definitions.md), [AR-0111](AR-0111-civilization-measures.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md) (49b, 49c), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [milestones](../../lore/mechanics/milestones.md) |
| Branch | `feat-ar-0112-milestone-engine` |
| PR | [#166](https://github.com/abrown5421/astral-reach/pull/166) |

## Context

Milestones are awarded automatically and in order once their criteria are met, and are never lost.

## Requirements

1. After each command and each resolved timer, check the next milestone; award it if met, then check the next, so several can be awarded at once (including during catch-up).
2. Criteria can be met in any order; the award order is always 1, 2, 3, …
3. Special rule: a Commander who founds before mapping the arrival system is awarded Survey at Landfall (49b).
4. Each award records the milestone and its game time in the Commander's state and emits a `MilestoneAwarded` event.
5. **Never lost:** nothing removes an awarded milestone (losing holdings, succession, neglect decay).
6. Award timing during catch-up uses the time the criterion became true, so ordering with other timers is deterministic.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Milestones award in order, several at once when earned together.
- [x] Survey at Landfall works.
- [x] Losing holdings never removes a milestone.
- [x] Catch-up gives the same awards in one advance as in many.

## Test plan

**Automated:**
- Sim tests, including the catch-up harness (AR-0011).

**Manual:**
- None; covered by tests.

## Out of scope

- Event presentation (AR-0115, AR-0116).

## Notes

Check cheaply: only the next unearned milestone needs evaluating after each step.

Built with: `packages/sim/src/milestones/engine.ts`. After each command and each resolved timer, every Commander's next milestone is checked, in ID order. If it's met, it's awarded and the next one is checked, so several can come at once, during catch-up too. A milestone is met when its core requirement holds and, from milestone 6, any 2 of its 3 paths. Survey is also met by founding the home world (Survey at Landfall, 49b). Criteria can be met in any order, but awards always go 1, 2, 3, … Each award is recorded in `state.milestones[commanderId].awarded` as {number, at} and emits `milestone-awarded` {number, id, name, stage}.

An award's time is the time of the command or timer after which its criteria first held. State changes only at those moments, so that is when the criteria became true, and catch-up gives the same awards in one advance as in many. Nothing removes an award.

`gameRules` wraps every command and timer kind with the check (`withMilestoneCommandChecks`, `withMilestoneTimerChecks`), using `rules.measures`. `addCommander` awards Expedition on joining. The measures are now lazy, so a check reads only what the next milestone's criteria name. The galaxy document is version 10: the migration gives every existing Commander Expedition at their `joinedAt`.

Walk: the local API loaded an older stored dev galaxy (14 Commanders) through the migration, each with Expedition at their join time, and the Postman Departments folder passed.
