# AR-0063 — Text types and text slots

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E06 Text and templates |
| Status | Done |
| Size | M |
| Depends on | [AR-0005](AR-0005-versioned-documents-and-migrations.md), [AR-0007](AR-0007-galaxy-state-model.md) |
| Canon | [0035](../../lore/decisions/0035-ai-characterization.md), [0083](../../lore/decisions/0083-ai-model-and-spending.md), [0093](../../lore/decisions/0093-template-text-storage.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 12 |
| Branch | `feat-ar-0063-text-types-and-text-slots` |
| PR | [#74](https://github.com/abrown5421/astral-reach/pull/74) |

## Context

Every generated thing with prose has seeded facts and a text slot that holds template or AI text (0035 AI-4). The slots and their types are the shared shape the template engine, the text service and the AI layer all use.

## Requirements

1. In `packages/sim`, a **text type registry**: each type declares its ID (for example `enclave-profile`, `species-description`, `successor-bio`, `event`), its **fallback tier** (event text, description, or showcase text, per 0083 65d), its hard length limit, whether it's short (inline) or long (fetched on open) per 0093, and the Zod schema of the facts it needs.
2. A **text slot key**: galaxy, text type and the subject's stable ID (for example an Enclave ID), so every Commander resolves the same slot.
3. A stored **text record** schema (versioned, AR-0005): slot key, status (`waiting-for-ai`, `ai`), AI text, model, prompt version, template version at the time, created and first-read times. Template text never appears in it (0093).
4. Add the galaxy's pinned **template version** to `GalaxyState` (AR-0007), set at creation, next to the generator version.
5. Facts are produced by pure functions in the sim from seeded and stored data; nothing reads text to make a decision (rule 12).

## Acceptance criteria

- [x] Text types validate their facts with their schemas.
- [x] Slot keys are stable and identical for every Commander.
- [x] Text records validate and contain no template text.
- [x] New galaxies record a template version.

## Test plan

**Automated:**
- Sim tests for the registry, slot keys and schemas.

**Manual:**
- None; covered by tests.

## Out of scope

- Real text types' facts and templates (their epics).
- Calling an AI (E33).

## Notes

Keep the type list open: each feature that writes prose registers its own text type.

Built with: a `text/` module in the sim: `defineTextType` (tier, delivery, length limit, facts schema), `checkFacts` and `defineTextTypeRegistry`; slots (`textSlot`, `textSlotId` / `parseTextSlotId`, `<text type>:<subject ID>`); the versioned `TEXT_DOCUMENT` record with statuses `template`, `waiting-for-ai` and `ai`; and galaxy state version 3 with `templateVersion` (migration 2 → 3 pins version 1). Glossary entries for Text Type, Text Slot and Template Version.
