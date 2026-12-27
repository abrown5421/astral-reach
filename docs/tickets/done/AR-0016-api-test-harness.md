# AR-0016 — API test harness

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0015](AR-0015-mongodb-layer.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0016-api-test-harness` |
| PR | [#19](https://github.com/abrown5421/astral-reach/pull/19) |

## Context

API tests run against a test database. They must be easy to write for every later epic.

## Requirements

1. Vitest setup for `apps/api` that starts the app on a random port with `APP_ENV=test` and a fresh, uniquely named test database per test file, dropped afterward.
2. Helpers for calling the API with built-in `fetch` and checking responses against their Zod schemas.
3. A controllable test clock through the AR-0014 hook.
4. Local runs use the Atlas development cluster through `MONGODB_URI` ([0107](../../lore/decisions/0107-development-database-on-atlas.md)); CI uses a MongoDB service container. Document both in `apps/api`'s README.
5. Wire the target into Nx so CI runs it with `nx affected`.
6. No new dev dependencies (no `supertest`, no in-memory MongoDB package).

## Acceptance criteria

- [x] A sample test (health and readiness) passes locally and in CI.
- [x] Test databases are isolated per file and cleaned up.
- [x] Tests can set the time.

## Test plan

**Automated:**
- The harness's own sample tests.

**Manual:**
- Run the API tests locally following the README.

## Out of scope

- Playwright (E04).

## Notes

If CI service containers prove unreliable, revisit with a new decision rather than adding a dependency quietly.
