# AR-0054 — Sign-up and sign-in screens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0053](AR-0053-routing-and-app-frame.md), [AR-0028](AR-0028-email-and-password.md), [AR-0031](../AR-0031-google-sign-in.md), [AR-0032](../AR-0032-discord-sign-in.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0054-sign-up-and-sign-in-screens` |
| PR | [#59](https://github.com/abrown5421/astral-reach/pull/59) |

## Context

Players sign up and sign in with email and password, Google or Discord, passing the neutral age step and accepting the Terms.

## Requirements

1. Sign-in: email and password, plus Google and Discord buttons that start the API's flows.
2. Sign-up: email, password (rules shown up front, checked as typed), display name (checked with the shared name filter, AR-0034), the **neutral date-of-birth step** (no hint of the required age) and Terms acceptance.
3. Social sign-up for a new identity goes through the same age and Terms step.
4. Messages never reveal whether an account exists.
5. Refused age: a neutral message; no retry path on that browser.
6. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Each method signs in end to end locally.
- [x] Sign-up enforces the password rules and the name filter before sending.
- [x] The age step is neutral.
- [x] Errors are generic where required.

## Test plan

**Automated:**
- Component tests for forms and validation.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Verification and reset screens (AR-0055).

## Notes

Social buttons are plain links to API routes; the API redirects back to the app after.

Built with: email and password only: Google and Discord are deferred (AR-0031, AR-0032 now note that they add their buttons to these screens). The password rules moved from the API into `packages/sim` (`passwordProblem`, with the common-password list still only in the API), so the form checks exactly what the API checks, as typed. The age step is three fields (day, month, year) with no default and no hint of an age; a refusal shows one neutral line, and the browser is marked in local storage (as well as the API's own httpOnly marker) so the form isn't offered again. Sign-up answers the same for a taken email (0109): the app signs in next, and only a 401 there means "check your email"; any other failure (a rate limit) says to sign in. Changed Terms (`mustAcceptTerms`) show an acceptance screen in front of the signed-in area. The browser walk found that sign-up and sign-in need the CSRF header (`X-Requested-With`), which the client only sent on refresh: every request now carries it. "Forgot your password?" links to `/reset-password`, built in AR-0055.
