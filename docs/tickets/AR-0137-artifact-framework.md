# AR-0137 — Artifact framework

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0007](done/AR-0007-galaxy-state-model.md) |
| Canon | [0100](../lore/decisions/0100-surveying-details.md) (S6), [0067](../lore/decisions/0067-hands-on-play.md) (P2), [0078](../lore/decisions/0078-puzzle-layers.md) |
| Branch | `feat-ar-0137-artifact-framework` |
| PR | |

## Context

Every solved puzzle becomes a saved, tradeable artifact reused across holdings. Surveying brings the first ones.

## Requirements

1. An Artifact schema: ID, kind (Survey Chart, Signature Profile; later Process, Route, Genome Design, Ship Design, Pathogen Profile, Treatment Protocol, …), owner (a civilization), payload (kind-specific, Zod), created time and source.
2. Artifacts belong to the civilization, so they survive succession.
3. A transfer function that **copies** the artifact to another owner (knowledge isn't lost by sharing); used by trade (E28).
4. A registry so each kind declares its payload schema and how it applies.
5. A view part listing the Commander's artifacts.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Artifacts validate per kind.
- [ ] Transfers copy.
- [ ] Artifacts survive a succession.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Trading (E28).

## Notes

Keep payloads small: store choices and results, not generated content.
