# AR-0369 — TTL-safe clocks in API tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0038](AR-0038-same-origin-routing.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `test-ar-0369-ttl-safe-api-tests` |
| PR | [#57](https://github.com/abrown5421/astral-reach/pull/57) |

## Context

CI failed once on PR #50 in `apps/api/src/routes/same-origin.db.test.ts`: the refresh after sign-in answered 401 instead of 200, and a rerun passed. The test runs on the default test clock (2026-01-01), so the refresh token it issues already lies in the past by real time. MongoDB's TTL monitor deletes by real time, about once a minute, so when its sweep lands between sign-in and refresh the token is gone and the refresh is `INVALID`. The harness already has `TTL_SAFE_CLOCK_START` for this; this test doesn't use it.

## Requirements

1. `same-origin.db.test.ts` starts its clock at `TTL_SAFE_CLOCK_START`.
2. Check every other `*.db.test.ts` that creates documents with a TTL index (refresh tokens, email tokens, rate-limit counters) and depends on them surviving within a test; move those to `TTL_SAFE_CLOCK_START` too.
3. The harness doc comment says when a test needs the TTL-safe start.

## Acceptance criteria

- [x] No API test depends on a TTL-indexed document dated in the real past.
- [x] `npx nx run api:test` passes.

## Test plan

**Automated:**
- The API tests.

**Manual:**
- None.

## Out of scope

- Changing the default test clock (test output is pinned to 2026-01-01).

## Notes

Found while merging E05 (PR #50).

Built with: the cause was worse than the default clock alone. `rate-limit.db.test.ts` sets `ttlMonitorSleepSecs: 1` on the CI MongoDB server to see a counter deleted, which makes the TTL monitor sweep every second for every test file running in parallel. `same-origin.db.test.ts` and `rate-limit.db.test.ts` now start at `TTL_SAFE_CLOCK_START` (every other test that issues tokens already did), and the harness comment says when a test needs it.
