# AR-0030 — Password reset

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0029](AR-0029-email-sending-and-verification.md) |
| Canon | [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0030-password-reset` |
| PR | [#32](https://github.com/abrown5421/astral-reach/pull/32) |

## Context

Players who forget their password reset it by email. A reset signs them out everywhere.

## Requirements

1. `POST /api/auth/request-reset`: always responds the same; sends a reset link if the email belongs to an account with a password.
2. A random, hashed, single-use reset token that expires (engine setting).
3. `POST /api/auth/reset-password`: token plus a new password (AR-0028 rules); sets the hash and revokes all refresh tokens (AR-0026).
4. Rate limits on requests.
5. Responses never reveal whether an email or account exists.

## Acceptance criteria

- [x] Reset works end to end through the dev outbox.
- [x] Old sessions stop working after a reset.
- [x] Tokens are single-use and expire.
- [x] Unknown emails get the same response.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: request a reset locally, use the outbox link, sign in with the new password.

## Out of scope

- Changing a password while signed in (part of AR-0033).

## Notes

Social-only accounts have no password to reset; they add one through linking (AR-0033).
