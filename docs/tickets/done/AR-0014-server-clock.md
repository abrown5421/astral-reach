# AR-0014 — Server clock

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0013](AR-0013-api-skeleton-and-config.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 1 and 7, shared-galaxy rule 1 |
| Branch | `feat-ar-0014-server-clock` |
| PR | [#17](https://github.com/abrown5421/astral-reach/pull/17) |

## Context

The sim never reads the clock; the API passes in "now". It must come from exactly one place so the dev clock (E04) can add an offset in local and test builds, and production always uses real time.

## Requirements

1. Add a `serverNow()` module in `apps/api`: the only place in the API that reads the system clock (integer milliseconds).
2. Provide a hook for an offset source; E04 supplies it. When `APP_ENV` is `production` or `staging`, the offset is always zero and the hook is ignored.
3. Add a lint rule in `apps/api` banning direct `Date.now()` or `new Date()` outside this module (tests excepted).
4. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] All API code gets the time through `serverNow()`.
- [x] An offset applies in `local` and `test` and never in `production` or `staging`.
- [x] Lint catches direct clock reads elsewhere.

## Test plan

**Automated:**
- Unit tests for each environment.
- A lint test with a fixture.

**Manual:**
- None; covered by tests.

## Out of scope

- Storing and changing the offset (E04).

## Notes

Keep the offset source an injected dependency so tests can control time without touching globals.

At the developer's request (2026-12-22), this ticket also starts the Postman collection in `tools/postman/` with the Health folder and a local environment, so every API ticket from here on can keep it current (Definition of Done). [AR-0047](AR-0047-postman-collection.md) completes it.
