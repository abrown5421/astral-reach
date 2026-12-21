# Astral Reach — Lore (canon)

This folder (`docs/lore/`) is the game's **canon**: a living tome of what the game is and how it operates. It's the **single source of truth** for what Astral Reach *is*: its vision, mechanics, world, lore, and the decisions behind them. Code implements canon; canon does not describe code.

Sibling folders: [tickets](../tickets/README.md) (work to be done) and [procedures](../procedures/README.md) (how development is done). Neither is canon.

If the code and the canon disagree, one of them is a bug — resolve it explicitly (fix the code, or amend the canon via a decision record). Never let them silently drift.

## Structure

| Path | Contents |
|------|----------|
| `00-vision.md` | The elevator pitch, player fantasy, and design pillars. Everything else must serve this. |
| `glossary.md` | Canonical terms. Use these words exactly — in docs, code identifiers, and UI. |
| `open-questions.md` | Unresolved design questions, tracked until they become decisions. |
| `decisions/` | Numbered decision records (ADRs) — design *and* technical. Append-only history of *why*. |
| `mechanics/` | Game systems: exploration, crew & departments, expansion, economy, etc. *(created as systems are designed)* |
| `world/` | Galaxy structure and procedural generation rules: galaxies, sectors, systems, bodies. *(created as needed)* |
| `story/` | Story, setting, history, factions, tone. |

## Document status

Every canon doc starts with a status line:

- **`Status: Draft`** — being explored; may change freely.
- **`Status: Canon`** — agreed; changes require a decision record.
- **`Status: Superseded by <link>`** — kept for history, no longer authoritative.

## Rules

1. One topic per file. Link between files rather than duplicating content.
2. Prefer concrete rules and numbers over vibes, once a system is designed.
3. Changing anything marked `Canon` requires a new entry in `decisions/`.
4. New terms go in `glossary.md` before they appear anywhere else.
