# AR-0045 — Dev state tools

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0039](AR-0039-dev-tools-guard.md), [AR-0017](AR-0017-galaxy-store.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools |
| Branch | `feat-ar-0045-dev-state-tools` |
| PR | [#46](https://github.com/abrown5421/astral-reach/pull/46) |

## Context

The debug panel needs to see raw state and reset galaxies.

## Requirements

1. `GET /api/dev/galaxies`: lists galaxies with ID, seed, generator version, Commander count and the scenario they came from (if any).
2. `GET /api/dev/galaxies/:id/state`: the raw `GalaxyState`, unfiltered, after advancing to now (no save).
3. `POST /api/dev/galaxies/:id/reset`: reloads the galaxy from its scenario, or recreates an empty galaxy from the same seed if it has none.
4. Resetting doesn't touch the dev clock; use the clock reset (AR-0040) when needed.
5. Every route here sits under `/api/dev/` behind the dev tools guard (AR-0039).

## Acceptance criteria

- [x] Listing, raw state and reset work.
- [x] Raw state is only reachable through the dev router.

## Test plan

**Automated:**
- API tests for each endpoint and the guard.

**Manual:**
- Postman: load a scenario, change something, reset it.

## Out of scope

- The panel screen (E05).

## Notes

Raw state can be large; that's acceptable for a dev tool.

Built with: a reset reloads the scenario placed so that it ends now (the dev clock is never moved, so the galaxy is never ahead of server time); with no scenario, the empty galaxy keeps its Commanders, so their accounts still work. The routes need a caller, like the dev clock.
