# AR-0042 — Scenario format and runner

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | M |
| Depends on | [AR-0041](AR-0041-dev-actions.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, [0061](../../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../../CLAUDE.md) dev tools |
| Branch | `feat-ar-0042-scenario-format-and-runner` |
| PR | [#42](https://github.com/abrown5421/astral-reach/pull/42) |

## Context

Any situation can be scripted as a seed plus commands plus time skips, because generation is deterministic and state only changes through commands. The runner builds that state anywhere: dev, tests and the solvability suite.

## Requirements

1. A Zod schema for scenario files: name, description, seed, generator version, a **relative** start (the scenario begins at the moment it's loaded; the runner takes a base time as an argument, fixed in tests), and ordered **steps**: add a Commander (with a label), run a command as a labeled Commander, skip time (game or real), run a dev action, and check an expectation (optional assertions for tests).
2. A pure runner in `packages/sim`: `runScenario(scenario, baseTime) → { state, events, now }`, using `advanceTo` between steps.
3. Clear errors that name the failing step when a command is rejected or an expectation fails.
4. Running the same scenario twice gives identical results.
5. The format is versioned (AR-0005) so old scenario files can be migrated.

## Acceptance criteria

- [x] A sample scenario with each step type runs and produces the expected state.
- [x] Failures name the step.
- [x] Runs are deterministic.

## Test plan

**Automated:**
- Sim tests for every step type, errors and determinism.

**Manual:**
- None; covered by tests.

## Out of scope

- Saving scenarios to the database (AR-0043).
- Recording scenarios from play (not planned).

## Notes

Keep step types minimal; new ones need a reason, since every one must stay deterministic.
