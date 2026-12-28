# AR-0384 — Insignia schema and part catalog

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Done |
| Size | M |
| Depends on | none |
| Canon | [0120](../../lore/decisions/0120-account-menu-and-insignia.md), [0118](../../lore/decisions/0118-cold-steel-visual-identity.md), [0008](../../lore/decisions/0008-monetization-principles.md) |
| Branch | `feat-ar-0384-insignia-schema-and-parts` |
| PR | [#96](https://github.com/abrown5421/astral-reach/pull/96) |

## Context

The Insignia (0120) is built from layered parts. The schema and the catalog of parts come first, so that the API, the renderer and the builder share one definition.

## Requirements

1. A Zod schema for an Insignia in `packages/sim`, with a schema version (architecture rule 9). Layers: frame (shape and edge), field (pattern), symbol, color slots (each a Cold Steel palette color name, never a raw color), and an optional Succession Mark (style and the Commander line it follows). An absent Insignia means the initials form.
2. A versioned part catalog: each part has an ID, its layer, a name and a **source**: `starter`, `earned` (with the unlock key that grants it) or `store`. No `store` parts exist until monetization is decided (Q109).
3. A starter set big enough to make distinct Insignias: at least 6 frames, 6 fields, 16 symbols and the palette's colors.
4. `validateInsignia(insignia, ownedUnlocks)`: every part exists, belongs to its layer, and is either a starter part or owned; colors are palette names.
5. Retired parts fall back to their layer's default when read (`normalizeInsignia`).
6. Glossary terms are used in identifiers (`Insignia`, `SuccessionMark`).

## Acceptance criteria

- [x] The schema rejects unknown parts, wrong layers, raw colors and unowned earned parts.
- [x] A retired part reads back as its layer's default.

## Test plan

**Automated:**
- Schema and validation tests, including a catalog snapshot so changes are deliberate.

**Manual:**
- None (sim only).

## Out of scope

- Drawing the parts (AR-0386).
- Storage (AR-0385).

## Notes

The part shapes themselves are drawn in AR-0386; this ticket names them.

Built with: Added `packages/sim/src/insignia/`, holding `InsigniaSchema` (schema version 1), the part catalog (version 1) and the palette names.
- **Starter parts:** 7 frames, 7 fields, 18 symbols and 3 Succession Mark styles.
- **Colors:** four slots (field, pattern, symbol, edge), each a Cold Steel token name.
- **Checks:** `insigniaProblems` checks a save against the catalog and the account's unlocks; `normalizeInsignia` reads retired or unknown parts back as their layer's defaults.
- **Earned parts:** none yet; they come with AR-0388. No store parts.
