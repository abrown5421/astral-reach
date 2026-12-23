# AR-0029 — Email sending and verification

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0028](done/AR-0028-email-and-password.md) |
| Canon | [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0029-email-sending-and-verification` |
| PR | |

## Context

Verification and password resets need email. Local and test builds must never send real mail.

## Requirements

1. **Gate:** before starting, choose an email provider and get the developer's approval for the dependency or HTTP integration and its cost (0053).
2. An email adapter interface with two implementations: the chosen provider, and a **dev outbox** that stores messages in a collection and logs a link (used in `local` and `test`).
3. Plain, text-first templates for verification, password reset and "someone tried to sign up with your email".
4. Verification: a random, hashed, single-use token that expires (engine setting); `POST /api/auth/verify-email` marks the email verified.
5. `POST /api/auth/resend-verification`, rate limited.
6. A dev-only endpoint to read the outbox (refused in `staging` and `production`).
7. Provider keys live only in Render's environment settings.

## Acceptance criteria

- [ ] Verification works end to end through the dev outbox.
- [ ] Tokens are single-use, expire and are stored hashed.
- [ ] No real email is sent in `local` or `test`.
- [ ] The provider is used only in `staging` and `production`.

## Test plan

**Automated:**
- API tests using the dev outbox.

**Manual:**
- Postman: sign up locally, read the outbox, verify the email.

## Out of scope

- Marketing or notification emails (none planned; 0036 rules out notifications).

## Notes

If the project stays portfolio-only, the dev outbox may be all that's ever needed; the provider gate can wait until a deploy needs real mail.
