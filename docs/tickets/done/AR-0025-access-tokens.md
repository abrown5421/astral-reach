# AR-0025 — Access tokens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | M |
| Depends on | [AR-0024](AR-0024-player-accounts.md), [AR-0020](AR-0020-command-path.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 4 |
| Branch | `feat-ar-0025-access-tokens` |
| PR | [#27](https://github.com/abrown5421/astral-reach/pull/27) |

## Context

Every request proves who is calling with a short-lived JWT, signed by the API and checked on every request.

## Requirements

1. Add `jose` (approved in E03 planning) to `apps/api`.
2. Sign access tokens with an asymmetric key (Ed25519) from environment settings; include account ID, roles and expiry (**15 minutes**, an engine setting). Support a key ID so keys can be rotated.
3. Auth middleware: reads `Authorization: Bearer …`, verifies signature and expiry, and attaches the account to the request; missing or bad tokens give 401.
4. Closed or deleted accounts are refused even with a valid token (one account lookup per request is acceptable).
5. The command and read paths (AR-0020, AR-0021) use the middleware; the acting Commander is the account's Commander in that galaxy.
6. The AR-0020 dev header keeps working **only** in `local` and `test`, for tests and scenarios; it's refused elsewhere.
7. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Valid tokens pass; expired, tampered, wrong-key and missing tokens give 401.
- [x] A closed account is refused.
- [x] Commands act as the token's account.
- [x] The dev header is refused in `staging` and `production`.

## Test plan

**Automated:**
- API tests for each token case and the environment guard.
- Unit tests for signing and verification.

**Manual:**
- Postman: call the read path with and without a token from a test sign-in.

## Out of scope

- Getting tokens (sign-in tickets).
- Refresh (AR-0026).

## Notes

Document how to generate the key pair locally and set it on Render.
