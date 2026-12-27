# AR-0373 — New text types in pinned galaxies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E06 Text and templates |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0064](done/AR-0064-template-engine.md), [AR-0066](done/AR-0066-text-service.md) |
| Canon | [0093](../lore/decisions/0093-template-text-storage.md), [0051](../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `feat-ar-0373-new-text-types-in-pinned-galaxies` |
| PR | |

## Context

Each galaxy pins its template version (0093), and a version is frozen once any galaxy uses it: its fixture fingerprints all of its sources. Version 1 is in use. So the first feature that adds a text type has to put its template in version 2. A galaxy pinned to version 1 then has no template for that type: `renderTemplate` throws, and the text service answers 500 for any view or text that includes it.

0093 freezes versions so "a template update never changes text players have already seen". A template for a type the version never had changes no text anyone has seen. Canon doesn't say how new types reach galaxies pinned to older versions. **The developer decides how before this is built.** The recommended option is listed first.

## Requirements

1. **Recommended: a new type renders with the version that introduced it.**
   - A galaxy pinned to version N renders a type with the newest version ≤ N that has it. If none has it, it uses the oldest version that does.
   - Each version's template for each type stays frozen, so the text is deterministic and never changes once seen.
   - The fixture test freezes each type within a version (a fingerprint per type) instead of the whole set, and a type a version doesn't have yet can be added to a later version only.
2. Alternative: allow adding templates for new types to a frozen version (an additive change). Existing types' templates stay frozen, checked by a fingerprint per type.
3. Either way, `renderTemplate` never throws for a registered type in any galaxy, and the template writing guide (`docs/procedures/writing-templates.md`, AR-0067) says how a new type ships.

## Acceptance criteria

- [ ] A text type added after a galaxy pinned its version renders in that galaxy.
- [ ] No template a galaxy already uses changes its output.
- [ ] Changing an existing type's template in a frozen version still fails the fixture test.

## Test plan

**Automated:**
- Sim tests with two template versions, where version 2 adds a type: galaxies pinned to 1 and 2 both render it; version 1's existing outputs are unchanged.
- An API test that a view including the new type answers 200 in a version-1 galaxy.

**Manual:**
- None; covered by tests.

## Out of scope

- Migrating galaxies to a newer template version.

## Notes

Found while writing the template guide (AR-0067). Nothing is affected until the first feature adds a text type after version 1 is in use; only the dev sample exists today.
