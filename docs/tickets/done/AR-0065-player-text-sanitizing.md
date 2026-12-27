# AR-0065 — Player text sanitizing

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E06 Text and templates |
| Status | Done |
| Size | S |
| Depends on | [AR-0034](AR-0034-name-filter.md) |
| Canon | [0035](../../lore/decisions/0035-ai-characterization.md) (rules), [0083](../../lore/decisions/0083-ai-model-and-spending.md) (65e), [0087](../../lore/decisions/0087-chat-safety.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 12 |
| Branch | `feat-ar-0065-player-text-sanitizing` |
| PR | [#75](https://github.com/abrown5421/astral-reach/pull/75) |

## Context

Player-written text (Commander, dominion, ship and colony names and so on) appears in templates, views and AI prompts. It must be safe to display and must never be read as instructions by an AI.

## Requirements

1. A pure function in `packages/sim` that cleans player text: trims, collapses whitespace, removes control and invisible characters, strips markup, and enforces a length limit per kind of text.
2. A separate function that **quotes player text for prompts**: wraps it in a clearly delimited data field and escapes the delimiter, so prompts treat it as data, never instructions (0083 65e). The AI layer (E33) must use it.
3. Works with the name filter (AR-0034): sanitize first, then filter.
4. Never changes text that's already clean (idempotent).

## Acceptance criteria

- [x] Control characters, markup and invisible characters are removed.
- [x] Limits hold.
- [x] Quoted text can't break out of its delimiters in tests with hostile inputs.
- [x] Clean text passes unchanged; running twice changes nothing.

## Test plan

**Automated:**
- Sim tests with hostile and ordinary samples.

**Manual:**
- None; covered by tests.

## Out of scope

- Chat messages (E25 applies its own rules, reusing this).

## Notes

Display escaping in React is automatic; this function is about content, not HTML escaping.

Built with: `sanitizePlayerText` (NFKC, control characters to spaces, invisible and format characters removed, markup tags stripped, whitespace collapsed, per-kind limits; repeated until stable, so it is idempotent), `quotePlayerTextForPrompt` (a `<player_text kind="…">` data field with `&`, `<` and `>` escaped) and `screenPlayerText` (sanitize, then the blocklist), in `packages/sim/src/moderation/player-text.ts`.
