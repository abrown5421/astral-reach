# AR-0034 — Name filter

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | none |
| Canon | [0087](../../lore/decisions/0087-chat-safety.md) (86d, 86h), [CLAUDE.md](../../../CLAUDE.md) architecture rule 12 |
| Branch | `feat-ar-0034-name-filter` |
| PR | [#34](https://github.com/abrown5421/astral-reach/pull/34) |

## Context

Display names now, and chat, Commander, dominion, ship, colony and Process names later, all share one slur and hate-term blocklist (0087).

## Requirements

1. A pure function in `packages/sim` that checks a text against the blocklist, catching common evasions (case, spacing, repeated letters, simple character swaps).
2. The blocklist is a data file in the repo with a documented process for updating it.
3. Returns a typed result (allowed, or refused with a reason category) without echoing the matched term.
4. Shared so the web app can check names before sending; the API always checks again.
5. Keep false positives low: test against a list of ordinary words that contain blocked substrings.

## Acceptance criteria

- [x] Blocked terms and their common evasions are refused.
- [x] The ordinary-word list passes.
- [x] The function is pure and has no dependencies.

## Test plan

**Automated:**
- Sim tests with blocked, evasive and innocent samples.

**Manual:**
- None; covered by tests.

## Out of scope

- The optional profanity filter for readers, and chat use (E25).

## Notes

Test fixtures for blocked terms should be stored encoded so the repo doesn't display them in plain text.
