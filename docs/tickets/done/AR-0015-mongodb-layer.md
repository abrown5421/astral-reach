# AR-0015 — MongoDB layer

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0013](AR-0013-api-skeleton-and-config.md) |
| Canon | [0006](../../lore/decisions/0006-tech-stack.md), [0031](../../lore/decisions/0031-hosting.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 8 and 9 |
| Branch | `feat-ar-0015-mongodb-layer` |
| PR | [#18](https://github.com/abrown5421/astral-reach/pull/18) |

## Context

MongoDB holds all stored state. Every read is validated by Zod, with no Mongoose.

## Requirements

1. Connect with the official driver using `MONGODB_URI`; one client per process, created at startup and closed on shutdown.
2. Provide typed collection helpers: each collection is registered with its Zod schema, and every document read is parsed with it. A document that fails validation is a typed error and is logged.
3. Writes validate the document before sending it.
4. Indexes are declared next to each collection and created idempotently at startup.
5. Collection names are prefixed or the database name is set per `APP_ENV`, so local, test, staging and production never share data.
6. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).
7. No new runtime dependencies beyond Express and the official MongoDB driver (approved in [0006](../../lore/decisions/0006-tech-stack.md)).

## Acceptance criteria

- [x] Reads return validated, typed documents; invalid stored data produces a typed error.
- [x] Invalid writes are refused before reaching the database.
- [x] Indexes exist after startup, and running startup twice is harmless.
- [x] Environments use separate databases.

## Test plan

**Automated:**
- API tests (AR-0016) for read validation, write validation and index creation.

**Manual:**
- Start the API locally against the Atlas development cluster ([0107](../../lore/decisions/0107-development-database-on-atlas.md)) and confirm `/ready` is 200.

## Out of scope

- Galaxy documents and concurrency (AR-0017).
- Bulk migration tools (only if needed later).

## Notes

Migration on read (AR-0005) is applied by the stores that own each document type, starting with AR-0017.
