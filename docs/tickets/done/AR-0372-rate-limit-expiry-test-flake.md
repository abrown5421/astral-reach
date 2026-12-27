# AR-0372 — Rate-limit expiry test flake

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0369](AR-0369-ttl-safe-api-tests.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `test-ar-0372-rate-limit-expiry-test-flake` |
| PR | [#73](https://github.com/abrown5421/astral-reach/pull/73) |

## Context

`apps/api/src/http/rate-limit.db.test.ts` > "expiry" > "deletes counters whose window has ended" failed once in CI on #69 ([run 52174684699](https://github.com/abrown5421/astral-reach/actions/runs/52174684699)) with `expected null not to be null`. The test inserts a counter whose window ended in 1970, then checks it exists before waiting for MongoDB's TTL monitor to delete it. On the CI container the test sets the monitor to run every second, so the monitor can delete the counter before that first check. AR-0369 exempted this test on purpose, because it's about expiry; its precondition still races.

## Requirements

1. The counter expires a few seconds after it's written (real time), so it exists when the test checks, and the test still proves the TTL monitor deletes it once its window ends.
2. No change to the rate limiter or its index.

## Acceptance criteria

- [x] The test's first check can't race the TTL monitor.
- [x] `npx nx run api:test` passes, on the CI container (1 s monitor) and on Atlas (60 s monitor).

## Test plan

**Automated:**
- The expiry test itself, run several times locally.

**Manual:**
- None.

## Out of scope

- Other TTL tests (AR-0369 covered them).

## Notes

Found while shipping AR-0062.

Built with: the expiry test's counter now has a window ending 5 s after it's written (real time), so it exists for the first check and then the TTL monitor deletes it; passed twice on Atlas (60 s monitor).
