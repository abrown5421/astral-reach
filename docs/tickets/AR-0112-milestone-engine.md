# AR-0112 — Milestone engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0110](done/AR-0110-milestone-definitions.md), [AR-0111](done/AR-0111-civilization-measures.md), [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md) (49b, 49c), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [milestones](../lore/mechanics/milestones.md) |
| Branch | `feat-ar-0112-milestone-engine` |
| PR | |

## Context

Milestones are awarded automatically and in order once their criteria are met, and are never lost.

## Requirements

1. After each command and each resolved timer, check the next milestone; award it if met, then check the next, so several can be awarded at once (including during catch-up).
2. Criteria can be met in any order; the award order is always 1, 2, 3, …
3. Special rule: a Commander who founds before mapping the arrival system is awarded Survey at Landfall (49b).
4. Each award records the milestone and its game time in the Commander's state and emits a `MilestoneAwarded` event.
5. **Never lost:** nothing removes an awarded milestone (losing holdings, succession, neglect decay).
6. Award timing during catch-up uses the time the criterion became true, so ordering with other timers is deterministic.
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Milestones award in order, several at once when earned together.
- [ ] Survey at Landfall works.
- [ ] Losing holdings never removes a milestone.
- [ ] Catch-up gives the same awards in one advance as in many.

## Test plan

**Automated:**
- Sim tests, including the catch-up harness (AR-0011).

**Manual:**
- None; covered by tests.

## Out of scope

- Event presentation (AR-0115, AR-0116).

## Notes

Check cheaply: only the next unearned milestone needs evaluating after each step.
