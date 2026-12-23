# 0110 — Email: a dev outbox now, the provider later

Status: Accepted
Date: 2026-12-23
Area: Technical
Builds on: [0053](0053-in-house-auth-and-age-limit.md) (email for verification and resets), [0091](0091-no-custom-domain-yet.md) (no custom domain yet), [0109](0109-email-sign-up-and-passwords.md)

## Context
AR-0029 needs email for verification, password resets, and the notice to an email's owner when someone tries to sign up with it (0109). 0053 asks for a provider to be chosen and approved first. The project isn't launched and has no custom domain (0091). Most providers deliver to players' inboxes only from a domain the sender owns, and the ones that don't tend to land in spam.

## Decision
- **No provider yet.** The API sends email through a small `Mailer` interface with two implementations:
  - **Dev outbox** (`local` and `test`): each message is stored in a `dev_outbox` collection and its link is logged. `GET /dev/outbox` reads it. Real mail is never sent.
  - **Not configured** (`staging` and `production`): sends nothing and logs an `email-not-sent` warning with the kind of email, never the address.
- Everything else is built now: templates, verification and reset tokens, and the routes. A deployed player can sign up and play, but their email stays unverified and resets don't arrive until a provider exists.
- **[AR-0367](../../tickets/AR-0367-production-hardening.md)** chooses the provider (with the developer's approval and its cost), once there's a domain. It adds a third `Mailer` with its key in Render's environment settings only. Nothing else changes.

## Alternatives considered
- **Resend over HTTP:** free for 3,000 emails a month, but until a domain is verified it only delivers to the account owner's own address.
- **Brevo over HTTP:** works without a domain by verifying one sender address, but mail sent through it from a free-mail address often lands in spam.

## Consequences
- Joining a galaxy needs a verified email (0052, 85d; enforced in E09), so on a deployed build that needs the provider first. Local and test builds verify through the outbox.
- The provider is needed before launch: [AR-0367](../../tickets/AR-0367-production-hardening.md) (production hardening, E37) tracks it.
