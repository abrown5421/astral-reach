# AR-0027 — Age gate and Terms

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0024](AR-0024-player-accounts.md) |
| Canon | [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0027-age-gate-and-terms` |
| PR | [#29](https://github.com/abrown5421/astral-reach/pull/29) |

## Context

Players must be 18+. The check is neutral, stores only the result, and a refused browser can't simply retry.

## Requirements

1. Every new account (any sign-in method) passes an age step before it's created: the client sends a date of birth; the API computes the age from `serverNow()` and stores only "verified 18+" and when. The date of birth is never stored or logged.
2. The request and response never hint at the required age.
3. Under 18: refuse, and set a long-lived, httpOnly **age-refused** marker cookie on that browser; later sign-up attempts from a browser with the marker are refused the same way.
4. The same step records acceptance of the current **Terms version** (a setting); a new Terms version can require re-acceptance at next sign-in (flag on the account).
5. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] An adult date creates the age result; the birth date appears nowhere in storage or logs.
- [x] An under-18 date is refused and marks the browser; a retry with an adult date from that browser is refused.
- [x] The Terms version is recorded.

## Test plan

**Automated:**
- API tests for each case, including a log check for the birth date.

**Manual:**
- Postman: try sign-up with an under-18 date, then an adult date with the same cookie jar.

## Out of scope

- The Terms text itself (E37).
- Reporting suspected minors (E25) and closing accounts (AR-0037).

## Notes

This is a light check, as 0053 intends; it isn't identity verification.
