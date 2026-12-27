# AR-0013 — API skeleton and config

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | none |
| Canon | [0006](../../lore/decisions/0006-tech-stack.md), [0031](../../lore/decisions/0031-hosting.md), [0075](../../lore/decisions/0075-nx-monorepo.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 4 |
| Branch | `feat-ar-0013-api-skeleton-and-config` |
| PR | [#16](https://github.com/abrown5421/astral-reach/pull/16) |

## Context

The API is a stateless Express service on Render. Everything in E02 and later hangs off this skeleton.

## Requirements

1. Create the Express app in `apps/api` with a separate `createApp(deps)` factory (for tests) and a `main` that starts the server.
2. Load settings from environment variables and validate them with Zod at startup: `APP_ENV` (`local`, `test`, `staging`, `production`), `PORT`, `MONGODB_URI`, `WEB_ORIGIN`, and room for later settings. Invalid or missing settings stop the process with a clear message.
3. `GET /health` returns 200 without touching the database; `GET /ready` returns 200 only if a database ping succeeds.
4. JSON body parsing with a size limit (in the tuning module as an engine setting).
5. Security headers set by a small in-house middleware: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, a strict `Content-Security-Policy` for API responses, and `Strict-Transport-Security` outside `local` and `test`.
6. CORS written in-house: only `WEB_ORIGIN` is allowed, with credentials (needed for the refresh cookie in E03); preflight handled.
7. Graceful shutdown on SIGTERM (Render sends it): stop accepting requests and close the database connection.
8. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).
9. No new runtime dependencies beyond Express and the official MongoDB driver (approved in [0006](../../lore/decisions/0006-tech-stack.md)).

## Acceptance criteria

- [x] The server starts with valid settings and refuses to start with invalid ones.
- [x] `/health` and `/ready` behave as described.
- [x] Requests from another origin are refused; the web origin is allowed with credentials.
- [x] The security headers are present on every response.
- [x] Oversized bodies get 413.

## Test plan

**Automated:**
- API tests (AR-0016) for health, readiness, CORS, headers and body limits.
- Unit tests for settings validation.

**Manual:**
- Postman: `GET /health` and `GET /ready` against a local server.

## Out of scope

- The database layer (AR-0015).
- Auth (E03).

## Notes

The `/ready` route uses the connection from AR-0015 once it lands; until then it can be wired to a stub in tests. The test harness (AR-0016) depends on AR-0015, so this ticket's API tests may land with AR-0016.
