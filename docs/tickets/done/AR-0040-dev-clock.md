# AR-0040 — Dev clock

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0039](AR-0039-dev-tools-guard.md), [AR-0014](AR-0014-server-clock.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, [0002](../../lore/decisions/0002-time-model.md), [0013](../../lore/decisions/0013-time-scale.md) |
| Branch | `feat-ar-0040-dev-clock` |
| PR | [#39](https://github.com/abrown5421/astral-reach/pull/39) |

## Context

Testing timers means skipping time. The API adds a stored offset to server time in local and test builds.

## Requirements

1. Store one time offset (milliseconds, never negative) in a dev collection, for the whole local database.
2. Feed it to the server clock hook (AR-0014), read once per request.
3. `GET /api/dev/clock`: real time, offset, and the resulting server time and game date.
4. `POST /api/dev/clock/skip`: skip by a game-time amount (for example 3 game months) or a real-time amount; the offset only grows.
5. `POST /api/dev/clock/reset`: sets the offset to zero (used with a galaxy reset; galaxies already advanced past that time simply wait until real time catches up, or are reset too).
6. Every route here sits under `/api/dev/` behind the dev tools guard (AR-0039).

## Acceptance criteria

- [x] Skipping time makes timers due and the next read resolves them.
- [x] The offset never goes negative or backward except through reset.
- [x] Game-time skips convert through the single constant (AR-0003).

## Test plan

**Automated:**
- API tests: skip, read, timers resolving after a skip, reset.

**Manual:**
- Postman: start a test timer, skip 6 hours, read the view.

## Out of scope

- Per-galaxy offsets (decided against in E04 planning).
- The debug panel screen (E05).

## Notes

The offset is read once per request by a middleware and carried through that request with Node's `AsyncLocalStorage`, so `serverNow` stays synchronous and nothing is kept between requests. `GET /api/dev/clock` shows a game date only for a named galaxy (`?galaxyId=`), since each galaxy has its own calendar (0104).


Tests use the harness's own clock control (AR-0016) rather than this endpoint, so they can run in parallel.
