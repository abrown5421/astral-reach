# AR-0033 — Linking sign-in methods

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0028](AR-0028-email-and-password.md), [AR-0031](AR-0031-google-sign-in.md), [AR-0032](AR-0032-discord-sign-in.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0033-linking-sign-in-methods` |
| PR | [#143](https://github.com/abrown5421/astral-reach/pull/143) |

## Context

One account can sign in several ways. Linking is explicit and only while signed in, so nobody can take over an account through a matching email.

## Requirements

1. While signed in: link Google or Discord (runs that provider's flow and attaches the identity), or add a password.
2. Unlink a method, refused if it would leave no way to sign in.
3. Change password (current password required when one exists); revokes other sessions.
4. An identity already attached to another account can't be linked.

## Acceptance criteria

- [x] Linking and unlinking work; the last method can't be removed.
- [x] A taken identity is refused.
- [x] Changing the password ends other sessions.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: sign in with a password, link a test provider, unlink the password.

## Out of scope

- Merging two existing accounts (not supported).

## Notes

Linking a provider confirms its email; if it matches the account email, the account email counts as verified.

AR-0055 built the account screens with email and password only: the Sign-in methods panel lists the methods and changes the password by emailed link. This ticket adds linking, unlinking (never the last method) and adding a password there (`apps/web/src/account/AccountPage.tsx`).

Built with: Linking, unlinking and passwords while signed in.
- **Signed flow cookie:** `ar_oauth` is now a JWT signed with the access-token key under its own audience (`createOAuthFlows` in `auth/oauth.ts`). It carries the flow's intent, `sign-in` or `link` with the account ID. Unsigned, it could have been forged to attach someone's own identity to another account.
- **Linking:** `POST /api/me/sign-in-methods/:provider/link` answers `{url}` and sets the flow cookie bound to the account. The shared callback attaches the identity and lands on `/account?link=<LinkResult>&provider=…`.
  - An identity on another account is never moved (`identity-taken`; the unique index backs this up).
  - A verified provider email that matches the account's verifies it.
- **Unlinking:** `DELETE /api/me/sign-in-methods/:method`; the last method is refused (`LAST_SIGN_IN_METHOD`).
- **Passwords:** `PUT /api/me/password` adds one (needs an email, `NO_EMAIL`) or changes it with the current one (`WRONG_PASSWORD`). A change revokes every refresh token (`password-changed`) and starts a new session here. It has its own limit (`PASSWORD_CHANGE_LIMIT`, the sign-in numbers per IP and account).
- **Web:** the Sign-in methods panel lists methods with Remove (disabled for the only one), shows Link buttons for set-up providers, and has the add or change password form. A forgotten password still gets a reset link. The `?link=` result shows as a notice.
- **Fixed along the way:** the account page compared `code` to `WRONG_PASSWORD`, but the API sends it as `details.reason`. The delete panel had the same bug, hidden because the API's message matched; both now read the reason.
