# AR-0117 — Milestone tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0112](done/AR-0112-milestone-engine.md), [AR-0113](done/AR-0113-unlock-registry.md), [AR-0114](done/AR-0114-milestone-visibility.md), [AR-0115](done/AR-0115-milestone-events-and-text.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0061](../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0117-milestone-tests-and-scenario` |
| PR | |

## Context

Milestones gate many systems, so their awarding and solvability need focused tests.

## Requirements

1. Several milestones earned at once during a long offline gap award in order and queue in order.
2. Losing holdings, a succession and neglect decay never remove a milestone.
3. **Solvability:** for every milestone 6–21, each pair of paths together with the core requirement is enough (no path is required), using fixture states.
4. No core requirement references Influence.
5. A `milestone-ladder` scenario: a civilization that earns three milestones in one skip.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `milestone-ladder` and walk the panel.

## Out of scope

- Pace tuning (E36).

## Notes

Use fixture providers for measures whose systems aren't built yet.
