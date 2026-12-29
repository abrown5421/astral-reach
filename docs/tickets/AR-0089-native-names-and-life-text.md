# AR-0089 — Native names and life text

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0086](done/AR-0086-enclave-identity.md), [AR-0064](done/AR-0064-template-engine.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md) (native names), [0035](../lore/decisions/0035-ai-characterization.md) (AI-2), [0093](../lore/decisions/0093-template-text-storage.md), template guide ([AR-0067](done/AR-0067-template-writing-guide.md)) |
| Branch | `feat-ar-0089-native-names-and-life-text` |
| PR | |

## Context

Enclave worlds already have native names; Enclaves, species and their descriptions are written from seeded facts by template, with AI later (0035).

## Requirements

1. Native names for Enclaves and the bodies they hold (0054): template name generators per archetype and culture, deterministic per Enclave.
2. Species names (scientific-style designations plus common names).
3. Register text types **enclave-profile** (showcase) and **species-description** (description) with their facts (AR-0063) and templates written to the guide (AR-0067), explaining traits through the environment.
4. Names pass the name filter (AR-0034).

## Acceptance criteria

- [ ] Names are deterministic and pass the filter.
- [ ] Each text type renders for sample Enclaves and species within its length limit.
- [ ] Different archetypes read noticeably differently.

## Test plan

**Automated:**
- Template fixture tests.

**Manual:**
- None; covered by tests.

## Out of scope

- AI writing (E33).

## Notes

Native names show only after first contact (0054); the reveal itself is E24.
