# AR-0062 — Playwright harness

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0061](done/AR-0061-debug-panel-screen.md) |
| Canon | [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0062-playwright-harness` |
| PR | |

## Context

Playwright covers a small set of key browser flows, usually starting from a scenario.

## Requirements

1. Playwright (approved as a dev dependency in 0051) set up as its own Nx target.
2. Starts the API (with dev tools on and a fresh test database) and the web app before tests, and stops them after.
3. Helpers: load a scenario, sign in as a scenario Commander, skip time.
4. First test: load `fresh-start`, sign in as its Commander, see the HUD with the Bridge panel.
5. Runs in CI with the MongoDB service container; screenshots and traces kept on failure.

## Acceptance criteria

- [ ] The first test passes locally and in CI.
- [ ] Failures keep traces.

## Test plan

**Automated:**
- The first end-to-end test.

**Manual:**
- Run the Playwright target locally.

## Out of scope

- Tests for later flows (their epics, kept to key flows only).

## Notes

Keep the suite small; most behavior is tested in the sim.
