# AR-0402 — Provider re-authentication

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0033](AR-0033-linking-sign-in-methods.md), [AR-0037](AR-0037-account-deletion.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0402-provider-reauthentication` |
| PR | [#144](https://github.com/abrown5421/astral-reach/pull/144) |

## Context

Deleting an account asks for the password again (AR-0037). Accounts made with Google or Discord have no password, so `POST /api/me/delete` refuses them with `NO_PASSWORD`. AR-0031 and AR-0032 shipped without the provider re-authentication the API README promised. This ticket lets those players confirm by signing in with their linked provider again.

## Requirements

1. While signed in, a player can start a re-authentication with a provider linked to the account: the provider's flow, with the `reauth` intent and the account in the signed flow cookie (AR-0033).
2. The callback accepts it only if the identity that comes back is the one already linked to that account. It then sets a short-lived proof (a signed httpOnly cookie, 5 minutes, for that account only) and returns to the account page.
3. `POST /api/me/delete` accepts the proof in place of the password. A proof for another account, an expired one, or none at all is refused as before.
4. Accounts with a password can confirm either way.
5. The web app's delete dialog offers "Confirm with Google" or "Confirm with Discord" for each linked provider, and is ready to finish the deletion after the player comes back.

## Acceptance criteria

- [x] An account with only Google or only Discord can delete itself after re-authenticating.
- [x] Another identity, another account's proof, or an expired proof is refused.
- [x] Accounts with a password can still delete with it.

## Test plan

**Automated:**
- API tests with recorded provider answers: the right identity, another identity, an expired proof, another account's proof.
- Web tests for the dialog's provider buttons and the return.

**Manual:**
- Browser: an account with a linked test provider starts re-authentication and lands back on the account page.

## Out of scope

- Re-authentication for other sensitive changes (unlinking, changing the email).

## Notes

Fixes the gap noted in `apps/api/README.md` ("Accounts without a password get 403 `NO_PASSWORD` until Google and Discord re-authentication").

Built with: Accounts without a password can delete themselves by signing in again with a linked provider.
- **Start:** `POST /api/me/reauth/:provider` (signed in, provider linked) answers `{url}`, with a `reauth` intent in the signed flow cookie (AR-0033).
- **Callback:** only if the identity that comes back is the one linked to the account does it set `ar_reauth`, a signed proof (`createReauthProofs`): its own audience, five minutes, `Path=/api/me`, `SameSite=Strict`. It lands on `/account?reauth=<ReauthResult>&provider=…`; another identity is `wrong-identity`.
- **Deletion:** `POST /api/me/delete` with `{}` reads the proof, which must name this account (else `REAUTH_REQUIRED`), and clears it. A password still works as before.
- **Web:** the delete panel offers "Confirm with Google/Discord" for each linked provider, opens ready to finish after a confirmed return, and asks again if the API says the proof is gone.
