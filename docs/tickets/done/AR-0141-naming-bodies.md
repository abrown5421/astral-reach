# AR-0141 — Naming bodies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0134](AR-0134-survey-levels.md), [AR-0034](AR-0034-name-filter.md), [AR-0075](AR-0075-names-and-designations.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md) (8f, designations), [0100](../../lore/decisions/0100-surveying-details.md) (S7), [0035](../../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0141-naming-bodies` |
| PR | [#197](https://github.com/abrown5421/astral-reach/pull/197) |

## Context

The first Commander to survey a body may name it; names are public.

## Requirements

1. The first Commander to complete any survey level of a body gets the naming right (recorded with time).
2. A `NameBody` command: name filter (AR-0034), length limits; the name is stored as a galaxy change and shown to everyone, always alongside the designation.
3. Bodies held or inhabited by an Enclave have a native name and can't be renamed; they show the designation until contact.
4. Naming is optional and can be done any time after the right is earned; the right doesn't pass to others.
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Only the first surveyor can name.
- [x] Filtered names are rejected.
- [x] Native-named bodies can't be renamed.

## Test plan

**Automated:**
- Sim and API tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Native names text (AR-0089).

## Notes

Names are player text: sanitize before any prompt (architecture rule 12).

Built with: Naming bodies (`packages/sim/src/survey/naming.ts`; 0054 8f, 0100 S7):

- **The naming right:** the first Commander to complete any survey level of a body earns it, recorded as a public `naming-right` change on the body's entity (the change's time is when it was earned). Later surveyors change nothing; the right never passes on. Survey completion grants it and emits `naming-right-earned`.
- **`name-body` command** (systemId, bodyId, name): only the right holder; a body is named once and keeps it (CONFLICT on a rename). The name is player text: cleaned (`sanitizePlayerText`, new kind `body-name`, 32 characters), checked by the name filter, at least 2 characters. Stored as a public `body-name` change; emits `body-named`.
- **Native names:** a body in a system an Enclave holds or inhabits (its placements' home and held systems) can't be named (NOT_ALLOWED). The check reads Enclave placements (slow), so only the command does it; the view shows the designation as before.
- **View:** each known body gains `name` (or null) and `canName` (the viewer holds the right and it has no name), beside `designation`.
- Design calls: a name is permanent once given (no renames, even by the holder); body names are 2–32 characters; "held" means every body in an Enclave's held systems at the galaxy's start; the native check happens when naming, so `canName` can be true for a native-named body until the command refuses.

Walk (local API, `fresh-start`): after an orbital scan of PMG-5228 k, naming it "<b></b> " was refused with 400 ("Write something first."), "Halcyon" was accepted and showed in the view beside its designation with `canName` false, and renaming it was refused with 422 ("already named Halcyon"). The Postman folder Galaxy / Surveying passed (24 requests).
