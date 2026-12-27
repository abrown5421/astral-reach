# AR-0055 — Account screens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0054](AR-0054-sign-up-and-sign-in-screens.md), [AR-0030](AR-0030-password-reset.md), [AR-0033](../AR-0033-linking-sign-in-methods.md), [AR-0035](AR-0035-profile-and-settings.md), [AR-0037](AR-0037-account-deletion.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0055-account-screens` |
| PR | [#62](https://github.com/abrown5421/astral-reach/pull/62) |

## Context

The rest of the account: verifying email, resetting a password, the profile, linked sign-in methods and deleting the account.

## Requirements

1. Email verification: a notice for unverified accounts with resend, and the page the email link opens.
2. Password reset: request and set-new-password pages.
3. Profile: display name (filtered) and settings.
4. Sign-in methods: link Google or Discord, add or change a password, unlink (never the last method).
5. Sign out, and sign out everywhere.
6. Delete account: explains what's deleted and what stays (Commanders become dormant, history remains), requires re-authentication and a typed confirmation.
7. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Each flow works end to end locally (emails through the dev outbox).
- [x] The last sign-in method can't be removed.
- [x] Deletion requires confirmation and re-authentication.

## Test plan

**Automated:**
- Component tests for each form.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Game settings like the Comms Setting (E25).

## Notes

Deletion copy must match what AR-0037 actually does.

Built with: email and password only. Linking, unlinking and adding a password wait for AR-0033 (deferred, now noted there), and there is no change-password route, so "Change password" sends the reset link to the account's email. The pages:
- `/verify-email?token=` and `/reset-password` (request, or `?token=` to set a new password) work signed in or out;
- the unverified-email notice, with "Send a new link", sits in the signed-in frame;
- the account page has panels for Profile (display name through the shared filter; email and whether it's verified; "no account settings yet"), Sign-in methods, Sessions (sign out, sign out everywhere behind a confirm dialog) and Delete account (copy matches AR-0037; it needs the password and the typed phrase "delete my account").

The header has a Sign out button, and sign-in says why the player is there ("You signed out.", "Your account was deleted."). The browser walk found two bugs, both fixed:
- ending the session inside a mutation and resetting the RTK Query cache aborted that mutation, so a successful reset showed "can't be reached". Sessions now end in `onQueryStarted` after the request finishes, and `SessionCacheReset` forgets cached data after the change renders;
- the API reports a bad or expired link as `VALIDATION` with `details.reason` `TOKEN_INVALID` or `TOKEN_EXPIRED`, not as an error code.
