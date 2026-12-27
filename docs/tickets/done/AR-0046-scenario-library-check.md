# AR-0046 — Scenario library check

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0042](AR-0042-scenario-format-and-runner.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, [CLAUDE.md](../../../CLAUDE.md) dev tools |
| Branch | `test-ar-0046-scenario-library-check` |
| PR | [#43](https://github.com/abrown5421/astral-reach/pull/43) |

## Context

Building a feature includes writing a scenario that reaches it. A scenario that silently stops loading is worse than none, so CI loads them all.

## Requirements

1. Create the repo's `scenarios/` folder with a README explaining the format and naming.
2. A test that runs every scenario file through the runner (AR-0042) and fails CI if any fails or any of its expectations fail.
3. A first `fresh-start` scenario: a new galaxy with one Commander at the start of the game. Later epics extend it or add their own scenarios.
4. The test is part of `packages/sim`'s test target so `nx affected` runs it when the sim changes.

## Acceptance criteria

- [x] Every scenario loads in CI.
- [x] A deliberately broken scenario fails the test (checked once, then removed).
- [x] `fresh-start` exists and loads.

## Test plan

**Automated:**
- The library test itself.

**Manual:**
- Load `fresh-start` locally through AR-0043.

## Out of scope

- Scenarios for later features (their tickets).

## Notes

Changing scenario files also triggers the sim tests; set the Nx inputs accordingly.
