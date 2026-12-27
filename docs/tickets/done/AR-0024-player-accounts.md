# AR-0024 — Player Accounts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | M |
| Depends on | [AR-0015](AR-0015-mongodb-layer.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [glossary: Player Account](../../lore/glossary.md) |
| Branch | `feat-ar-0024-player-accounts` |
| PR | [#26](https://github.com/abrown5421/astral-reach/pull/26) |

## Context

A Player Account is the real person; a Commander is their role in one galaxy. Every auth feature stores its data here.

## Requirements

1. Define the `PlayerAccount` Zod schema (in `packages/sim`'s `contract` folder where the web needs it, stored by `apps/api`): account ID (in-house, never a provider ID), display name, email (optional, unique when present, stored lowercased), email verified flag, sign-in identities (password hash, Google subject, Discord ID), age check result and when, accepted Terms version and when, roles, settings, status (active, closed, deleted), created time.
2. An `accounts` collection with unique indexes on email and on each provider identity.
3. A link from an account to its Commanders: galaxy ID and Commander ID per galaxy, **at most one Commander per galaxy** (enforced by an index or schema rule).
4. Store functions: create, find by ID, by email, by provider identity; update.
5. No game data is keyed on provider IDs (0052).
6. No auth state in memory: everything needed is in the token or MongoDB ([CLAUDE.md](../../../CLAUDE.md) architecture rule 4).

## Acceptance criteria

- [x] Accounts validate on read and write.
- [x] Duplicate emails or provider identities are refused.
- [x] A second Commander in the same galaxy for one account is refused.
- [x] Provider IDs appear only in the identities list.

## Test plan

**Automated:**
- API tests for the store functions, uniqueness and the one-per-galaxy rule.

**Manual:**
- None beyond tests; endpoints arrive in later tickets.

## Out of scope

- Sign-in flows (later tickets).
- Creating Commanders (E09).

## Notes

Display names are filtered by AR-0034 when set (AR-0035).
