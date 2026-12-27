# AR-0026 — Refresh tokens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | L |
| Depends on | [AR-0025](AR-0025-access-tokens.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [0091](../../lore/decisions/0091-no-custom-domain-yet.md) |
| Branch | `feat-ar-0026-refresh-tokens` |
| PR | [#28](https://github.com/abrown5421/astral-reach/pull/28) |

## Context

Access tokens last 15 minutes. Refresh tokens keep a player signed in, are rotated on every use, stored hashed so they can be revoked, and travel in a first-party cookie (0091).

## Requirements

1. Issue a random refresh token at sign-in; store only its hash, with account ID, a **family ID**, expiry (an engine setting) and device label.
2. `POST /api/auth/refresh`: reads the cookie, checks the hash, revokes that token, issues a new one in the same family plus a new access token.
3. **Reuse detection:** presenting an already-used token revokes the whole family (likely theft).
4. Cookie: `httpOnly`, `Secure` on HTTPS, `SameSite=Strict`, host-only, path limited to `/api/auth` (0091). Cookie parsing and setting are written in-house (no new dependency).
5. CSRF guard: refresh and sign-out require a custom request header the browser only sends from the app's own scripts.
6. `POST /api/auth/sign-out` revokes the current token; `POST /api/auth/sign-out-all` revokes every token for the account.
7. Expired tokens are removed by an expiry index.
8. A helper to revoke all of an account's tokens, for password changes, resets, bans and deletion.
9. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Refresh rotates and returns a new access token.
- [x] Reusing an old token revokes the family and gives 401.
- [x] Sign-out and sign-out-all work.
- [x] Cookie flags are as specified.
- [x] Refresh without the CSRF header fails.

## Test plan

**Automated:**
- API tests for rotation, reuse detection, sign-out, cookie flags, CSRF and expiry.

**Manual:**
- Postman: sign in, refresh twice, then reuse the first refresh token and confirm the session ends.

## Out of scope

- Sign-in methods (later tickets).
- The web app's token handling (E05).

## Notes

Refresh tokens are only ever compared by hash; raw tokens are never logged (AR-0018 redaction).
