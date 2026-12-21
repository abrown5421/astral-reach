# 0052 — Authentication and accounts

Status: Accepted, amended by [0053](0053-in-house-auth-and-age-limit.md) (Auth0 replaced by in-house auth)
Date: 2026-12-12
Area: Technical, Design
Resolves: Q85 (except age and chat safety, now Q86)
Related: [0006](0006-tech-stack.md), [0009](0009-galaxy-lifecycle-and-encounters.md), [0010](0010-permanent-galaxies-neglect-decay.md), [0031](0031-hosting.md)

## Decision

### 85a: Auth0
- **Auth0** handles sign-in, passwords, resets, and social login. The developer knows it.
- **Cost:** third-party summaries (not yet checked against Auth0's own page) put the free plan at **up to 25,000 monthly active users**. Paid B2C plans start around $35/month for 500 MAU and rise to roughly $700/month at 10,000 MAU (Essentials). Confirm current pricing and free-plan features before launch.
- **Keep it replaceable:** the game stores its own account ID and maps the Auth0 user ID to it. No game data is keyed on Auth0 IDs, so the provider could be swapped later.

### 85b: sign-in methods
**Google, Discord, and email + password.**

### 85c: accounts and Commanders
- A **Player Account** is the real person; a **Commander** is their role in one galaxy.
- One account may have Commanders in several galaxies, but **only one Commander per galaxy.**

### 85d: multiple accounts
Light checks: a verified email or social login is required; joining galaxies is rate-limited.

### 85e: no guest play
An account is required before joining a galaxy.

### 85f: sessions with JWTs
- Auth0 issues **JWT access tokens.** The web app sends the token with each request (`Authorization: Bearer …`), and the API **verifies its signature** against Auth0's public keys on every request. Nothing is held in memory (architecture rule 4), and no cookies are needed, so cross-domain cookie blocking doesn't apply.
- The web app keeps sessions alive with **refresh-token rotation**, which avoids relying on third-party cookies.
- A custom domain is optional, not required.

### 85h: deleting an account
Each of the player's Commanders goes the way of an inactive player: dormant, then derelict, shrinking through neglect decay. Personal data (email, profile) is deleted; their changes to the galaxy remain as shared history.

### Profile
Minimal: display name (filtered; others see it), sign-in identity, settings, and the list of their Commanders and galaxies.

## Consequences
- New dependencies when coding starts: Auth0's React SDK (web) and a JWT-verification library for Express (API).
- **Pricing cliff:** beyond the free plan, costs per user are much higher than hosting costs. 25,000 monthly players would be roughly 1,000 full galaxies, so it's a success problem, but monetization ([0008](0008-monetization-principles.md)) has to cover it.
- Q86 (age and chat safety) stays open.
