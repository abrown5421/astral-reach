# AR-0055 — Account screens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0054](done/AR-0054-sign-up-and-sign-in-screens.md), [AR-0030](done/AR-0030-password-reset.md), [AR-0033](AR-0033-linking-sign-in-methods.md), [AR-0035](done/AR-0035-profile-and-settings.md), [AR-0037](done/AR-0037-account-deletion.md) |
| Canon | [0052](../lore/decisions/0052-authentication-and-accounts.md), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0055-account-screens` |
| PR | |

## Context

The rest of the account: verifying email, resetting a password, the profile, linked sign-in methods and deleting the account.

## Requirements

1. Email verification: a notice for unverified accounts with resend, and the page the email link opens.
2. Password reset: request and set-new-password pages.
3. Profile: display name (filtered) and settings.
4. Sign-in methods: link Google or Discord, add or change a password, unlink (never the last method).
5. Sign out, and sign out everywhere.
6. Delete account: explains what's deleted and what stays (Commanders become dormant, history remains), requires re-authentication and a typed confirmation.
7. Meets the accessibility baseline in [0092](../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [ ] Each flow works end to end locally (emails through the dev outbox).
- [ ] The last sign-in method can't be removed.
- [ ] Deletion requires confirmation and re-authentication.

## Test plan

**Automated:**
- Component tests for each form.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Game settings like the Comms Setting (E25).

## Notes

Deletion copy must match what AR-0037 actually does.
