# AR-0062 — Playwright harness

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0061](AR-0061-debug-panel-screen.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0062-playwright-harness` |
| PR | [#69](https://github.com/abrown5421/astral-reach/pull/69) |

## Context

Playwright covers a small set of key browser flows, usually starting from a scenario.

## Requirements

1. Playwright (approved as a dev dependency in 0051) set up as its own Nx target.
2. Starts the API (with dev tools on and a fresh test database) and the web app before tests, and stops them after.
3. Helpers: load a scenario, sign in as a scenario Commander, skip time.
4. First test: load `fresh-start`, sign in as its Commander, see the HUD with the Bridge panel.
5. Runs in CI with the MongoDB service container; screenshots and traces kept on failure.

## Acceptance criteria

- [x] The first test passes locally and in CI.
- [x] Failures keep traces.

## Test plan

**Automated:**
- The first end-to-end test.

**Manual:**
- Run the Playwright target locally.

## Out of scope

- Tests for later flows (their epics, kept to key flows only).

## Notes

Keep the suite small; most behavior is tested in the sim.

Built with: the `web-e2e` Nx project (`npm run e2e`): Playwright 1.66.1 with Chromium; `webServer` starts the built API on port 3021 (`APP_ENV=test`, dev tools, a per-run signing key, a fresh `astral-reach-test-e2e-*` database through the new test-only `DATABASE_NAME` setting) and the web dev server on 5183; setup sweeps databases left by runs that stopped early and teardown drops the run's own; helpers in `tests/dev.ts`; traces and screenshots kept on failure and uploaded by the new CI `e2e` job (MongoDB service container).
