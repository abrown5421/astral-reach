# AR-0033 — Linking sign-in methods

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0028](done/AR-0028-email-and-password.md), [AR-0031](done/AR-0031-google-sign-in.md), [AR-0032](done/AR-0032-discord-sign-in.md) |
| Canon | [0052](../lore/decisions/0052-authentication-and-accounts.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0033-linking-sign-in-methods` |
| PR | |

## Context

One account can sign in several ways. Linking is explicit and only while signed in, so nobody can take over an account through a matching email.

## Requirements

1. While signed in: link Google or Discord (runs that provider's flow and attaches the identity), or add a password.
2. Unlink a method, refused if it would leave no way to sign in.
3. Change password (current password required when one exists); revokes other sessions.
4. An identity already attached to another account can't be linked.

## Acceptance criteria

- [ ] Linking and unlinking work; the last method can't be removed.
- [ ] A taken identity is refused.
- [ ] Changing the password ends other sessions.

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
