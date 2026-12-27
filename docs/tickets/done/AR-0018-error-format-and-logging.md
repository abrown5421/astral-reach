# AR-0018 — Error format and logging

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0013](AR-0013-api-skeleton-and-config.md) |
| Canon | [0006](../../lore/decisions/0006-tech-stack.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 8 |
| Branch | `feat-ar-0018-error-format-and-logging` |
| PR | [#21](https://github.com/abrown5421/astral-reach/pull/21) |

## Context

Every failure should reach the web app in one predictable shape, and logs should help debug without leaking secrets.

## Requirements

1. Define the error response schema in `packages/sim`'s `contract` folder (Zod only): code, message, optional details, request ID.
2. Map typed errors and sim rejections to HTTP codes: validation 400, not allowed 403, not found 404, conflict after retries 409, rule rejection 422, rate limited 429, unexpected 500.
3. Give each request an ID, returned in a response header and included in logs and errors.
4. An in-house JSON logger writing to stdout with levels; it removes tokens, cookies, passwords and keys from anything logged.
5. No stack traces or internal messages in responses outside `local` and `test`.
6. No new runtime dependencies beyond Express and the official MongoDB driver (approved in [0006](../../lore/decisions/0006-tech-stack.md)).

## Acceptance criteria

- [x] Every error response matches the schema.
- [x] Each mapping returns the right status.
- [x] Logs are JSON and contain the request ID; secrets never appear.
- [x] Production-mode responses hide internals.

## Test plan

**Automated:**
- API tests for each mapping and for redaction.

**Manual:**
- Postman: send an invalid request and check the error shape and request ID header.

## Out of scope

- External log services or metrics (E37 if needed).

## Notes

The `contract` folder in `packages/sim` holds API request and response schemas (decided in E02 planning); it stays Zod-only and pure.
