# AR-0081 — Life trait model

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0005](done/AR-0005-versioned-documents-and-migrations.md) |
| Canon | [0095](../lore/decisions/0095-life-generation.md) (L3), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [life and civilizations](../lore/world/life-and-civilizations.md), [life model sketch](../lore/world/life-model-sketch.md) |
| Branch | `feat-ar-0081-life-trait-model` |
| PR | |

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

- [ ] Schemas validate sample data for each layer.
- [ ] Every trait is tagged.
- [ ] No overlapping fields remain.
- [ ] Units follow the naming rules.

## Test plan

**Automated:**
- Schema tests and a tag-completeness test.

**Manual:**
- None; covered by tests.

## Out of scope

- Generating values (later tickets).

## Notes

Keep the trait list lean; adding a trait later is cheap, removing one used by text is not.
