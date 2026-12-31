# AR-0137 — Artifact framework

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0007](AR-0007-galaxy-state-model.md) |
| Canon | [0100](../../lore/decisions/0100-surveying-details.md) (S6), [0067](../../lore/decisions/0067-hands-on-play.md) (P2), [0078](../../lore/decisions/0078-puzzle-layers.md) |
| Branch | `feat-ar-0137-artifact-framework` |
| PR | [#193](https://github.com/abrown5421/astral-reach/pull/193) |

## Context

Every solved puzzle becomes a saved, tradeable artifact reused across holdings. Surveying brings the first ones.

## Requirements

1. An Artifact schema: ID, kind (Survey Chart, Signature Profile; later Process, Route, Genome Design, Ship Design, Pathogen Profile, Treatment Protocol, …), owner (a civilization), payload (kind-specific, Zod), created time and source.
2. Artifacts belong to the civilization, so they survive succession.
3. A transfer function that **copies** the artifact to another owner (knowledge isn't lost by sharing); used by trade (E28).
4. A registry so each kind declares its payload schema and how it applies.
5. A view part listing the Commander's artifacts.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Artifacts validate per kind.
- [x] Transfers copy.
- [x] Artifacts survive a succession.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Trading (E28).

## Notes

Keep payloads small: store choices and results, not generated content.

Built with: The artifact framework (`packages/sim/src/artifacts/`):

- **Artifact:** `{id: artifact-N, kind, owner, payload, createdAt, source}`. Kinds are the glossary's: Survey Chart, Signature Profile, Process, Route, Genome Design, Ship Design, Pathogen Profile, Treatment Protocol. Source is `made` (with the activity) or `copied` (from which artifact and owner).
- **Owner:** the civilization, by its Commander ID, which every succession keeps; nothing is tied to an individual, so artifacts survive succession.
- **Per-kind payloads:** `ARTIFACT_PAYLOADS` (pure Zod) lists each kind's payload schema; the galaxy state checks stored payloads against it when read. A kind without an entry can't be made or stored yet (AR-0140 adds the first two).
- **Registry:** `artifactKind({kind, payload, title, received?})`; `ARTIFACT_REGISTRY` is the game's (empty until AR-0140). `received` is what holding a copy does (a Survey Chart merges into knowledge).
- **`makeArtifact`** validates the payload; **`copyArtifact`** copies to another owner (the original stays), runs `received`, and refuses a copy to its own holder. Trade (E28) will call it.
- **View part `artifacts`:** the civilization's artifacts, oldest first, with titles.
- Galaxy state v22 (`artifacts`, migration from v21: empty).

Walk (local API): `fresh-start` saved at state version 22 with no artifacts, and the view's `artifacts` part was empty. Making and copying artifacts is covered by sim tests until AR-0140 adds a real kind.
