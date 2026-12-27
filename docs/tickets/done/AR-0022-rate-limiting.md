# AR-0022 — Rate limiting

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E02 API and persistence |
| Status | Done |
| Size | M |
| Depends on | [AR-0015](AR-0015-mongodb-layer.md), [AR-0018](AR-0018-error-format-and-logging.md) |
| Canon | [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [0087](../../lore/decisions/0087-chat-safety.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 4 |
| Branch | `feat-ar-0022-rate-limiting` |
| PR | [#24](https://github.com/abrown5421/astral-reach/pull/24) |

## Context

Sign-in, chat and commands need rate limits. With a stateless API, counters can't live in memory, so they live in MongoDB.

## Requirements

1. A reusable limiter middleware: a named limit with a window and a maximum, keyed by account, by IP, or both.
2. Counters stored in a MongoDB collection with an expiry index so old windows delete themselves; increments are atomic.
3. Over the limit returns 429 with the shared error shape and a `Retry-After` header.
4. Limits are configured in the tuning module (engine settings, or tagged with their numbers question where canon has one, such as Q113 for chat).
5. A general default limit applies to the command and read paths.
6. The API keeps no game state in memory between requests and runs no background loops or timers ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).
7. No new runtime dependencies beyond Express and the official MongoDB driver (approved in [0006](../../lore/decisions/0006-tech-stack.md)).

## Acceptance criteria

- [x] Requests beyond a limit get 429 with `Retry-After`.
- [x] Counters are shared across two app instances in tests (two servers, one database).
- [x] Expired windows disappear.

## Test plan

**Automated:**
- API tests including a two-instance test.

**Manual:**
- Postman: send requests quickly to a low local limit and see 429.

## Out of scope

- Specific limits for sign-in (E03) and chat (E25), which reuse this.

## Notes

Behind Render's proxy, read the client IP from the trusted forwarding header only; document the setting.
