# AR-0032 — Discord sign-in

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0026](done/AR-0026-refresh-tokens.md), [AR-0027](done/AR-0027-age-gate-and-terms.md) |
| Canon | [0052](../lore/decisions/0052-authentication-and-accounts.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0032-discord-sign-in` |
| PR | |

## Context

Discord sign-in through OAuth 2.0, implemented in the API with no SDK.

## Requirements

1. Authorization code flow with **PKCE** and `state` in a short-lived httpOnly cookie.
2. Exchange the code and fetch the user with built-in `fetch`; require a **verified** Discord email.
3. Existing identity: sign in. New identity: age gate and Terms first (AR-0027), then create the account.
4. No automatic merge with an existing account that has the same email (as AR-0031).
5. Client settings and redirect URLs documented for `localhost` and the Render address.
6. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [ ] Sign-in works locally with a test Discord app.
- [ ] Unverified Discord emails are refused.
- [ ] Bad state or PKCE is refused.
- [ ] New players pass the age gate first.

## Test plan

**Automated:**
- API tests with recorded Discord responses.

**Manual:**
- Browser or manual redirect: sign in with Discord locally.

## Out of scope

- Discord community features (none planned).

## Notes

Request only the scopes needed to read the user's ID and verified email.

AR-0054 shipped the sign-in and sign-up screens without social buttons while this provider is deferred: this ticket adds the "Continue with Discord" button to both (`apps/web/src/auth/SignInPage.tsx`, `SignUpPage.tsx`), and a new identity goes through the same age and Terms step.
