# AR-0067 — Template writing guide

| Field | Value |
|-------|-------|
| Type | docs |
| Epic | E06 Text and templates |
| Status | Done |
| Size | S |
| Depends on | [AR-0064](AR-0064-template-engine.md) |
| Canon | [0035](../../lore/decisions/0035-ai-characterization.md), [0083](../../lore/decisions/0083-ai-model-and-spending.md) (65e), [glossary](../../lore/glossary.md) |
| Branch | `docs-ar-0067-template-writing-guide` |
| PR | [#79](https://github.com/abrown5421/astral-reach/pull/79) |

## Context

Template writing is real work: the game must read well without AI (0035). A guide keeps every feature's templates consistent.

## Requirements

1. Add `docs/procedures/writing-templates.md` and link it from the procedures README.
2. Cover: tone (matches the calm, serious console voice); using glossary terms exactly; length per text type; how many variants each template needs (a minimum per tier); writing from facts only, never inventing rules or numbers; handling dark events (Atrocities, purges, eradication) seriously without gratuitous detail (0083 65e); how player-written names appear.
3. Include one worked example: facts → template with variants → sample outputs.
4. Add a checklist item to the Definition of Done: features with prose include templates written to the guide.

## Acceptance criteria

- [x] The guide exists, is linked, and includes a worked example.
- [x] The Definition of Done mentions it.

## Test plan

**Automated:**
- None (documentation).

**Manual:**
- Read the guide and the example.

## Out of scope

- Prompt writing for AI (E33 gets its own guidance).

## Notes

AI prompts in E33 should reuse the same tone rules so template and AI text read as one voice.

Built with: `docs/procedures/writing-templates.md`, linked from the procedures README. It covers tone (the calm console voice), glossary terms, facts only (texts are shared, so write only from facts every reader may know), lengths per tier, minimum variants per tier, dark events, player-written names, a worked outbreak example rendered with the real engine, and the steps to ship a text type. The Definition of Done gains "features with prose include templates written to the template guide". New types in galaxies pinned to older template versions are tracked in AR-0373.
