# AR-0028 — Email and password

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | M |
| Depends on | [AR-0026](AR-0026-refresh-tokens.md), [AR-0027](AR-0027-age-gate-and-terms.md), [AR-0022](AR-0022-rate-limiting.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [0109](../../lore/decisions/0109-email-sign-up-and-passwords.md) |
| Branch | `feat-ar-0028-email-and-password` |
| PR | [#30](https://github.com/abrown5421/astral-reach/pull/30) |

## Context

Email and password is one of the three sign-in methods, with in-house hashing.

## Requirements

1. `POST /api/auth/sign-up`: email, password, display name, date of birth, Terms acceptance; creates the account through the age gate (AR-0027) with the email unverified, then signs in.
2. Hash passwords with Node's built-in **`scrypt`**, a per-password salt and parameters stored with the hash so they can be raised later.
3. **Password rules:** 12 to 128 characters, no composition rules, refused if it's on a bundled list of the most common passwords.
4. `POST /api/auth/sign-in`: email and password; on success issues tokens (AR-0025, AR-0026).
5. Responses never reveal whether an email or account exists. Sign-up with an existing email responds the same as success and emails the owner instead (once AR-0029 exists).
6. Rate limits (AR-0022) on sign-up and sign-in by IP and by email.
7. Passwords are never logged or returned.
8. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Sign-up and sign-in work end to end.
- [x] Weak, short, long and common passwords are refused with clear messages.
- [x] Wrong passwords and unknown emails give the same response.
- [x] Limits return 429.
- [x] Hashes use scrypt with stored parameters.

## Test plan

**Automated:**
- API tests for each case and for timing-safe comparison.

**Manual:**
- Postman: sign up, sign out, sign in, then try a wrong password.

## Out of scope

- Email verification (AR-0029).
- Two-factor sign-in (not at launch; see the board's Future list).

## Notes

Sign-up answers the same 202 whether or not the email was free, and never signs in; the client calls sign-in straight after ([0109](../../lore/decisions/0109-email-sign-up-and-passwords.md), chosen by the developer because requirements 1 and 5 can't both hold).

Unverified accounts can sign in but can't join a galaxy until verified (enforced in E09, per 0052 85d).
