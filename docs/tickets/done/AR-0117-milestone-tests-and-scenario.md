# AR-0117 — Milestone tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E11 Milestones |
| Status | Done |
| Size | M |
| Depends on | [AR-0112](AR-0112-milestone-engine.md), [AR-0113](AR-0113-unlock-registry.md), [AR-0114](AR-0114-milestone-visibility.md), [AR-0115](AR-0115-milestone-events-and-text.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0117-milestone-tests-and-scenario` |
| PR | [#170](https://github.com/abrown5421/astral-reach/pull/170) |

## Context

Milestones gate many systems, so their awarding and solvability need focused tests.

## Requirements

1. Several milestones earned at once during a long offline gap award in order and queue in order.
2. Losing holdings, a succession and neglect decay never remove a milestone.
3. **Solvability:** for every milestone 6–21, each pair of paths together with the core requirement is enough (no path is required), using fixture states.
4. No core requirement references Influence.
5. A `milestone-ladder` scenario: a civilization that earns three milestones in one skip.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `milestone-ladder` and walk the panel.

## Out of scope

- Pace tuning (E36).

## Notes

Use fixture providers for measures whose systems aren't built yet.

Built with: Tests in `packages/sim/src/milestones/`:

- `offline.test.ts`: Survey through Small Colony earned together during a 3-day gap, awarded in order at one time and queued in order, the same in one advance as in hourly steps. Awards stay when the facts that earned them are gone, when holdings are lost, and through six weeks of neglect decay.
- `solvability.test.ts`: for every milestone 6–21, the core and any two paths are enough, one path is not. No core requirement uses Influence.

There is no succession system yet; its never-lost test belongs with it.

To earn milestones by their criteria before those systems exist, dev builds have `set-dev-milestone-facts` (`dev/dev-milestone-facts.ts`): stand-in flags, population and holdings that the dev measure providers read. The game's own rules never use them. The `milestone-ladder` scenario sets the four early flags with a Science drill running, and the check after the drill's timer awards Survey, Landfall and Settlement at once.

The solvability test also checks that each Development path's department level is unlocked before it's needed. The one exception is milestone 11: 0098 asks for 3 departments at level 4, and level 4 unlocks at 11 itself. That leaves Expansion + Influence as the only pair there. Flagged for a design call; the test pins it.

Walk: the local API loaded `milestone-ladder` (four events open; Survey, Landfall and Settlement at one time), closed three in order, refused a repeat (422), and passed the Postman Dev actions folder; the dev clock was reset after.
