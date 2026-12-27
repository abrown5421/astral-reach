# AR-0052 — API client

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0048](AR-0048-web-app-setup.md), [AR-0026](AR-0026-refresh-tokens.md), [AR-0018](AR-0018-error-format-and-logging.md) |
| Canon | [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [0091](../../lore/decisions/0091-no-custom-domain-yet.md), [0006](../../lore/decisions/0006-tech-stack.md) |
| Branch | `feat-ar-0052-api-client` |
| PR | [#54](https://github.com/abrown5421/astral-reach/pull/54) |

## Context

Every screen talks to the API through RTK Query, with tokens handled in one place.

## Requirements

1. An RTK Query base query calling `/api` with the access token from memory (never local storage).
2. On a 401: call the refresh endpoint once (with the CSRF header, AR-0026), store the new token and retry; if refresh fails, go to sign-in.
3. Parallel requests share a single refresh attempt.
4. Parse error responses with the shared error schema (AR-0018); show the request ID on unexpected errors.
5. Validate key responses (the Commander view) with their Zod schemas in development builds.
6. On load, try a silent refresh so a reload keeps the player signed in.

## Acceptance criteria

- [x] Expired tokens refresh transparently.
- [x] Many parallel 401s cause one refresh.
- [x] A failed refresh signs the player out.
- [x] A reload keeps the session.

## Test plan

**Automated:**
- Unit tests with mocked responses for each case.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Specific endpoints (added by the screens that use them).

## Notes

Holding the access token only in memory is why the silent refresh on load matters.

Built with: the session is a Redux slice in memory; one refresh in flight per store; endpoints opt out of refreshing with `extraOptions: { skipRefresh: true }`. A refresh that fails while signed in ends the session as `session-ended` and `SessionRedirect` goes to `/sign-in` (a placeholder page until AR-0054); with no session to restore on load the player is just signed out. The dev-build check uses a `queryFn` that returns `INVALID_RESPONSE`, wired for the Commander view (`useCommanderViewQuery`).
