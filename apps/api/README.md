# apps/api

The Express API: it holds the true game state and runs every command through `packages/sim`. Stateless by rule: no game state in memory between requests, no background loops ([CLAUDE.md](../../CLAUDE.md) architecture rule 4).

## Running locally

1. Copy `.env.example` (repo root) to `.env` and fill in `MONGODB_URI` with the Atlas development cluster's connection string ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)). Set `APP_ENV=local` and `WEB_ORIGIN=http://localhost:5173`.
2. `npm run api` builds the sim and the API, then starts it on `PORT` (default 3000). Ctrl+C shuts it down cleanly.

Invalid or missing settings stop the process with a list of the bad ones; values are never printed.

## Routes

| Route         | Purpose                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `GET /health` | 200 `{"status":"ok"}` whenever the process is up; never touches the database.   |
| `GET /ready`  | 200 if a database ping succeeds, otherwise 503 with `"database":"unreachable"`. |

Errors always look like `{"error":{"code","message"}}`.

## Layout

- `settings.ts`: environment variables, validated with Zod at startup.
- `app.ts`: `createApp(deps)`, the app factory tests use with stubs; starts nothing.
- `main.ts`: wires the real dependencies, listens, and shuts down on SIGTERM (Render) or SIGINT.
- `server.ts`: `listen` and graceful `shutdown`.
- `clock.ts`: `createServerClock`, the only place the API reads the system clock (AR-0014). Requests get "now" from the `serverNow` dependency. A dev clock offset (E04) applies only in `local` and `test`; lint bans direct clock reads elsewhere (`lint/clock.test.mjs` proves it).
- `database/`: the MongoDB layer (AR-0015).
  - `connection.ts`: `openDatabase`, the process's one client. Each `APP_ENV` uses its own database, `astral-reach-<APP_ENV>` ([0107](../../docs/lore/decisions/0107-development-database-on-atlas.md)).
  - `collection.ts`: `defineCollection({ name, schema, indexes })` and typed collections. Every read is parsed with the Zod schema (`_id` is stripped unless the schema declares it); every write is validated first. Failures are a `DocumentValidationError` (`INVALID_STORED_DOCUMENT` on read, which is also logged; `INVALID_DOCUMENT` on write, which never reaches the database).
  - `collections.ts`: the registry of every collection. At startup the API pings the database and creates each collection's declared indexes (safe to repeat), and exits if the database can't be reached.
- `http/`: in-house security headers, CORS (only `WEB_ORIGIN`, with credentials; other origins get 403) and JSON errors (body limit from `tuning.engine.maxRequestBodyBytes`, 413 above it).

## Postman

The collection and a local environment live in [`tools/postman/`](../../tools/postman/README.md). Each API ticket adds its requests there.

## Tests

`npx nx run api:test`. App tests run on a random port with a stubbed database. Database tests (`*.db.test.ts`) use a real MongoDB: `MONGODB_TEST_URI`, else `MONGODB_URI`, else the repo's `.env`. Each file gets its own `astral-reach-test-<random>` database, dropped afterward. With no connection string (CI, until AR-0016 adds a MongoDB service container) they're skipped.
