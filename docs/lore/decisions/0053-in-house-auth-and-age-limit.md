# 0053 — In-house authentication, and an 18+ age limit

Status: Accepted, completed by [0087](0087-chat-safety.md) (chat safety), amended by [0091](0091-no-custom-domain-yet.md) (no custom domain required)
Date: 2026-12-12
Area: Technical, Design
Amends: [0052](0052-authentication-and-accounts.md) (replaces Auth0 with in-house auth; 85a, 85f)
Partly resolves: Q86 (age; chat stays open)

## Context
The developer has built auth systems before and sees no need for a provider. The developer also wants players to be 18 or older.

## Decision

### In-house auth with JWTs
- **No auth provider.** The API issues and verifies its own tokens.
- Everything else in 0052 stands: Google, Discord, and email + password; one Commander per galaxy per account; no guest play; light multi-account checks; account deletion; minimal profile.

### Design *(direction; details settled when coding starts)*
- **Passwords:** hashed with a slow, salted algorithm (Node's built-in `scrypt`, or argon2id/bcrypt with approval). Never stored or logged in plain text.
- **Social login:** Google and Discord through standard OAuth 2.0 / OpenID Connect, implemented in the API.
- **Access tokens:** short-lived **JWTs** (e.g. 15 minutes), signed by the API, held in memory by the web app, sent as `Authorization: Bearer …`, and verified on every request. Stateless (architecture rule 4).
- **Refresh tokens:** long-lived, **rotated on every use**, stored **hashed in MongoDB** so they can be revoked (logout, password change, ban). Sent as an **httpOnly, Secure, SameSite cookie.**
- **Custom domain:** for that cookie to work, the web app and API need to share a site (e.g. `app.` and `api.` subdomains of one domain). Browsers block cross-site cookies between two `onrender.com` addresses. A custom domain is therefore required (a small yearly cost).
- **Rate limiting** of sign-in and sign-up, stored in MongoDB rather than in memory (architecture rule 4).
- **Email:** verification and password resets need an email-sending service (a new dependency and a small cost, chosen when coding starts).
- **JWT library:** a well-tested one (e.g. `jose`) rather than hand-rolled signing; a new dependency for approval at coding time.

### 18+ only
- **Players must be 18 or older.**

### How the age limit works (accepted)
- **Neutral age gate at sign-up:** ask for date of birth without hinting at the required age. Under 18 is refused, and the browser is flagged so the person can't simply retry with a different date.
- **Store only the result** (verified 18+ and when), not the full date of birth.
- **Terms of service** state the 18+ requirement.
- **Report and remove:** players can report a suspected minor; confirmed underage accounts are closed and their personal data deleted.
- **Nothing in the game or its marketing is aimed at children.**
- **No ID checks at launch.** Third-party age verification (ID or face scans) costs money per check, collects sensitive data, and isn't generally required for games. Revisit if a launch country requires it.
- Not legal advice: confirm with a lawyer before launch.

## Consequences
- More to build and maintain than with a provider, but no per-user cost.
- An 18+ minimum takes the strictest children's-privacy rules (COPPA, under 13) off the table, provided the age gate is honest and underage accounts are removed when found.
- Still open in Q86: whether live chat stays, and its safety tools.
