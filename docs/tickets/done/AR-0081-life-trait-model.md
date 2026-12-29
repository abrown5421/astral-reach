# AR-0081 — Life trait model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0005](AR-0005-versioned-documents-and-migrations.md) |
| Canon | [0095](../../lore/decisions/0095-life-generation.md) (L3), [0032](../../lore/decisions/0032-life-layers-and-enclaves.md), [life and civilizations](../../lore/world/life-and-civilizations.md), [life model sketch](../../lore/world/life-model-sketch.md) |
| Branch | `feat-ar-0081-life-trait-model` |
| PR | [#119](https://github.com/abrown5421/astral-reach/pull/119) |

## Context

Life needs one clean data model before anything is generated. The sketch has overlapping fields; 0095 adopts its review notes.

## Requirements

1. Zod schemas in `packages/sim` for **organism traits**, **species**, **population**, and the Enclave layers (**culture**, **civilization**, **faction**), following the six layers.
2. Every trait is tagged **mechanical** or **descriptive** in its schema metadata; a test fails if a trait has no tag.
3. Merge the sketch's overlapping fields (adaptability, cooperation, diplomatic disposition, technological level, individualism vs. collectivism) into single fields.
4. Explicit units in names (`temperatureKelvin`, `gravityG`); percentages 0–100; probabilities 0–1; time in game years.
5. Species definitions never contain head counts (populations are separate).
6. Kinds of life include non-carbon, collective, distributed, synthetic and energy-based; no single intelligence score (sapience comes from several cognitive traits).
7. UL disposition (Hostile, Neutral, Friendly) and Enclave type (Pre-spacefaring, Local Spacefarer, Interstellar Power).
8. Add a note to the sketch doc that the schemas are now the definition.

## Acceptance criteria

- [x] Schemas validate sample data for each layer.
- [x] Every trait is tagged.
- [x] No overlapping fields remain.
- [x] Units follow the naming rules.

## Test plan

**Automated:**
- Schema tests and a tag-completeness test.

**Manual:**
- None; covered by tests.

## Out of scope

- Generating values (later tickets).

## Notes

Keep the trait list lean; adding a trait later is cheap, removing one used by text is not.

Built with: `packages/sim/src/life/` holds the life model as Zod schemas for the six layers: Organism, Species, Population, and an Enclave's Culture, Civilization and Faction, gathered in `EnclaveSchema`. Every field is tagged in the `lifeTraits` registry as mechanical, descriptive or a reference (an ID). Numeric traits carry a unit that appears in the field name; percentages are 0–100 and odds 0–1. A test walks every schema and fails on an untagged field, a number without a unit, a misnamed unit, or a trait name used twice.

The sketch's overlapping fields are each merged into one field: adaptability, cooperation, diplomatic disposition and technology level, and individualism vs. collectivism became one collectivism scale. Species hold no head counts and no single intelligence score; sapience comes from six cognition traits. `unclassified` holds a UL's Disposition and Threat and is null for sapient species. The vocabularies include non-carbon, synthetic and energy Biochemistries and collective and distributed Life Forms. The glossary gained Biochemistry, Life Form and Threat, and the sketch now says the schemas are the definition.
