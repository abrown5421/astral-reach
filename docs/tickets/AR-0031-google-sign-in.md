# AR-0031 — Google sign-in

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0026](done/AR-0026-refresh-tokens.md), [AR-0027](done/AR-0027-age-gate-and-terms.md) |
| Canon | [0052](../lore/decisions/0052-authentication-and-accounts.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0031-google-sign-in` |
| PR | |

## Context

Google sign-in through standard OpenID Connect, implemented in the API with no provider SDK.

## Requirements

1. Authorization code flow with **PKCE** and a `state` value, both kept in a short-lived httpOnly cookie (no server memory).
2. Exchange the code with built-in `fetch`; verify the ID token's signature against Google's published keys with `jose`, plus issuer, audience, expiry and nonce.
3. Existing account with this Google identity: sign in. New identity: send the player through the age gate and Terms (AR-0027) before creating the account; the Google email is recorded as verified if Google says so.
4. A new Google identity whose email matches an existing account does **not** merge; the player is told to sign in and link it (AR-0033).
5. Client ID, secret and redirect URLs come from settings; document setting them up in Google's console for `localhost` and the Render address.
6. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [ ] Sign-in works locally with a test Google project.
- [ ] Bad state, bad PKCE and invalid tokens are refused.
- [ ] New players pass the age gate before an account exists.
- [ ] No automatic merge by email.

## Test plan

**Automated:**
- API tests with recorded Google responses and a local test key set.

**Manual:**
- Browser: sign in with Google locally (once E05 has a button) or follow the redirect by hand.

## Out of scope

- Other providers.

## Notes

Google projects in testing mode allow a limited list of test users, which suits the portfolio stage.

AR-0054 shipped the sign-in and sign-up screens without social buttons while this provider is deferred: this ticket adds the "Continue with Google" button to both (`apps/web/src/auth/SignInPage.tsx`, `SignUpPage.tsx`), and a new identity goes through the same age and Terms step.
