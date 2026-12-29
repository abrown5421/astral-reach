# AR-0089 — Native names and life text

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0086](AR-0086-enclave-identity.md), [AR-0064](AR-0064-template-engine.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md) (native names), [0035](../../lore/decisions/0035-ai-characterization.md) (AI-2), [0093](../../lore/decisions/0093-template-text-storage.md), template guide ([AR-0067](AR-0067-template-writing-guide.md)) |
| Branch | `feat-ar-0089-native-names-and-life-text` |
| PR | [#127](https://github.com/abrown5421/astral-reach/pull/127) |

## Context

Enclave worlds already have native names; Enclaves, species and their descriptions are written from seeded facts by template, with AI later (0035).

## Requirements

1. Native names for Enclaves and the bodies they hold (0054): template name generators per archetype and culture, deterministic per Enclave.
2. Species names (scientific-style designations plus common names).
3. Register text types **enclave-profile** (showcase) and **species-description** (description) with their facts (AR-0063) and templates written to the guide (AR-0067), explaining traits through the environment.
4. Names pass the name filter (AR-0034).

## Acceptance criteria

- [x] Names are deterministic and pass the filter.
- [x] Each text type renders for sample Enclaves and species within its length limit.
- [x] Different archetypes read noticeably differently.

## Test plan

**Automated:**
- Template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- AI writing (E33).

## Notes

Native names show only after first contact (0054); the reveal itself is E24.

Built with: Template version 3 (`text/templates/v3.ts`, frozen by `fixtures/templates-v3.ts`, `CURRENT_TEMPLATE_VERSION` 3) adds five text types. Under 0116, galaxies pinned to earlier versions render them from version 3.
- **`native-name`** (`life/names.ts`): Enclave and body native names. The sound family comes from the archetype (hard, flowing, chitter, stately, drifting); a disciplined founding culture (discipline ≥ 60) clips names to two syllables. Subjects: `enclaveNameSubject`, `bodyNameSubject` (system IDs hold `:`, which subjects can't).
- **`species-name`** (genus plus an epithet that follows habitat or home world) and **`species-common-name`** (a feature from world and body, and three synonyms for its role). Subject: `speciesNameSubject`.
- **`enclave-profile`** (showcase, 2,000) and **`species-description`** (description, 1,200), with facts builders `enclaveProfileFacts` and `speciesDescriptionFacts`:
  - each archetype has its own paragraph;
  - profiles leave out A.R.I. opinion and View of Uplift;
  - descriptions explain gravity, temperature, radiation and eyes through the home world.
- Every name part passes the name filter in every combination (over 6,000).
- Delivery to players (inline or long-text sources) waits for first contact (E24), since native names show only after contact.
- The Enclave placement regression test got a 60 s timeout: it timed out under full-run load.
- README updated.
