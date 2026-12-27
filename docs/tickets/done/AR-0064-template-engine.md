# AR-0064 — Template engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E06 Text and templates |
| Status | Done |
| Size | M |
| Depends on | [AR-0063](AR-0063-text-types-and-text-slots.md), [AR-0002](AR-0002-seed-hierarchy.md) |
| Canon | [0035](../../lore/decisions/0035-ai-characterization.md), [0083](../../lore/decisions/0083-ai-model-and-spending.md), [0093](../../lore/decisions/0093-template-text-storage.md), [0004](../../lore/decisions/0004-seeded-generation.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 12 |
| Branch | `feat-ar-0064-template-engine` |
| PR | [#76](https://github.com/abrown5421/astral-reach/pull/76) |

## Context

The game must read well on templates alone (0035). Template text is generated on demand and must be identical every time for the same thing (0093).

## Requirements

1. A pure template engine in `packages/sim`: `renderTemplate(textType, facts, seed, templateVersion) → string`.
2. Templates are data (versioned files in the sim), with placeholders for facts and **variants** chosen by a seeded stream (AR-0002) from the subject's ID, so different subjects read differently but each subject always reads the same.
3. Grammar helpers: plurals, "a" or "an", lists ("A, B and C"), number formatting, capitalization, and possessives.
4. Conditional sections driven by facts (for example a line only if an Enclave is spacefaring).
5. Templates for a version are frozen once any galaxy uses that version; changes go into a new template version (like generator versions, AR-0006).
6. Output respects the text type's length limit; a test fails if any template can exceed it with valid facts.
7. Player-written values in facts pass through AR-0065 before rendering.
8. A sample text type with templates and tests; real templates come with their features.

## Acceptance criteria

- [x] Same facts, seed and version always give the same text.
- [x] Different subjects get different variants.
- [x] Grammar helpers handle edge cases (one item, zero items, vowels).
- [x] Length limits hold for every valid facts combination tested.
- [x] Changing a frozen version's templates fails a fixture test.

## Test plan

**Automated:**
- Sim tests with fixture outputs per template version; property-style tests over many seeds for length and determinism.

**Manual:**
- None; covered by tests.

## Out of scope

- The template writing guide (AR-0067).
- Real templates (their epics).

## Notes

No template library dependency; the engine is small and in-house so its output is fully under the sim's determinism rules.

Built with: a pure engine in `packages/sim/src/text/template.ts` (`compileTemplate`, `renderTemplate`, `textSeed`, `defineTemplateVersions`) with a small syntax: facts with grammar filters, `{#if}` sections and `{#pick}` variants drawn per position from the slot seed. Grammar helpers in `grammar.ts`; template version 1 in `templates/v1.ts`, frozen by `fixtures/templates-v1.ts` (a source fingerprint plus sample outputs); the dev-only `dev-sample` text type (`dev/dev-text.ts`); text types gained `playerText` (sanitized before rendering) and `examples`.
