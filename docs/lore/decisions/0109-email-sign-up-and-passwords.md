# 0109 — Email sign-up that reveals nothing, and password handling

Status: Accepted
Date: 2026-12-23
Area: Technical
Builds on: [0052](0052-authentication-and-accounts.md), [0053](0053-in-house-auth-and-age-limit.md) (in-house auth, the age gate)

## Context
AR-0028 asked for two things that can't both hold. Sign-up should sign the player in, and sign-up with an email that already has an account should answer exactly like a successful one, so nobody can use it to learn who plays. A response carrying working tokens can't be faked for someone else's email, so a sign-up that signs in always reveals whether the email was free.

## Decision
- **Sign-up always gives the same answer.** `POST /api/auth/sign-up` answers 202 with the same body whether it created an account or the email was taken. It never signs in. When the email was taken, its owner is told by email instead (once AR-0029 exists).
- **The client signs in next.** Straight after sign-up, the web app calls `POST /api/auth/sign-in` with the same email and password. A new player lands signed in, as before. Someone trying another person's email gets sign-in's generic "wrong email or password", which says nothing about whether the account exists.
- **Sign-in never reveals an account either.** An unknown email, a wrong password, an account with no password, and a closed or deleted account all get the same 401 `INVALID_CREDENTIALS`. Each still runs a full password hash, so response times match.
- **Passwords:**
  - Hashed with Node's built-in `scrypt`, a random salt per password, and the parameters stored in the hash. A successful sign-in rehashes when the parameters have been raised.
  - Passwords are normalized (NFKC) before hashing and compared in constant time.
  - Rules: 12 to 128 characters, no composition rules. Refused if it's on the bundled common-password list (SecLists' copy of the NCSC top 100,000, MIT), one repeated character, or contains the email's name or the display name.
- **Rate limits** on sign-up and sign-in, by IP and by email address.

## Alternatives considered
- **Sign in directly and answer 409 for a taken email:** one request fewer, and common practice, but anyone can check whether an email has an account. Rate limits slow that down without stopping it.
- **Sign-up answers "check your email" and signs in only through the verification link:** reveals nothing, but a new player can't play until the email arrives, and email isn't built yet (AR-0029).

## Consequences
- The web app's sign-up form makes two requests, sign-up then sign-in, and shows sign-in's errors.
- A player who signs up with an email they already use gets "wrong email or password" if they typed a new password. The email to the owner (AR-0029) explains what happened.
