# AR-0170 — Pathogen puzzle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0168](done/AR-0168-disease-and-outbreaks.md), [AR-0137](done/AR-0137-artifact-framework.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md), [0067](../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0170-pathogen-puzzle` |
| PR | |

## Context

A new outbreak starts from an unknown pathogen; lab tests narrow it down.

## Requirements

1. Each outbreak has a seeded pathogen and a short candidate list, narrowed for free by symptoms and exposure source.
2. Lab test commands (culture, stain, sequencing panel, exposure tracing, treatment trial), ~30–60 min and supplies each; each rules candidates out or reveals a trait.
3. Naming the pathogen: a correct call cuts research time and gives a targeted treatment; a wrong guess costs only time and doses.
4. **Pathogen Profile** and **Treatment Protocol** artifacts.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tests narrow candidates correctly.
- [ ] A correct name speeds research.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
