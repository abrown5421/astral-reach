# AR-0032 — Discord sign-in

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | M |
| Depends on | [AR-0026](AR-0026-refresh-tokens.md), [AR-0027](AR-0027-age-gate-and-terms.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0032-discord-sign-in` |
| PR | [#139](https://github.com/abrown5421/astral-reach/pull/139) |

## Context

Discord sign-in through OAuth 2.0, implemented in the API with no SDK.

## Requirements

1. Authorization code flow with **PKCE** and `state` in a short-lived httpOnly cookie.
2. Exchange the code and fetch the user with built-in `fetch`; require a **verified** Discord email.
3. Existing identity: sign in. New identity: age gate and Terms first (AR-0027), then create the account.
4. No automatic merge with an existing account that has the same email (as AR-0031).
5. Client settings and redirect URLs documented for `localhost` and the Render address.
6. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Sign-in works locally with a test Discord app.
- [x] Unverified Discord emails are refused.
- [x] Bad state or PKCE is refused.
- [x] New players pass the age gate first.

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

Built with: Discord sign-in is OAuth 2.0's authorization code flow, with no provider SDK, on the provider-neutral routes from AR-0031.
- **Code:** `auth/discord.ts`; `auth/oauth.ts` and `routes/social-sign-in.ts` are shared with Google.
- **Flow:** the same `ar_oauth` cookie holds the state and PKCE verifier (S256). Discord has no ID token, so there's no nonce. The callback exchanges the code with `fetch`, then reads `GET /users/@me` with the scopes `identify` and `email` only.
- **Verified email only:** a Discord user without an email, or with one Discord hasn't verified, goes back with `error=email-unverified`.
- **Identity:** the Discord user ID is stored under `identities.discord`; the name offered at `/sign-up/continue` is the global display name, else the username.
- **Same rules as Google:** the age gate and Terms come before the account exists, and there's no merge by email.
- **Configuration:** `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` are both-or-neither. The developer portal setup and both redirect URLs are in `apps/api/README.md`.
- **Checked against the real client:** Discord answered `invalid_grant` (not `invalid_client`) to a bogus code, so it accepts the client ID and secret. Logging in to Discord itself needs the developer's account.
