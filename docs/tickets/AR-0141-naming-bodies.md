# AR-0141 — Naming bodies

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0134](done/AR-0134-survey-levels.md), [AR-0034](done/AR-0034-name-filter.md), [AR-0075](done/AR-0075-names-and-designations.md) |
| Canon | [0054](../lore/decisions/0054-exploring-a-system.md) (8f, designations), [0100](../lore/decisions/0100-surveying-details.md) (S7), [0035](../lore/decisions/0035-ai-characterization.md) |
| Branch | `feat-ar-0141-naming-bodies` |
| PR | |

## Context

The first Commander to survey a body may name it; names are public.

## Requirements

1. The first Commander to complete any survey level of a body gets the naming right (recorded with time).
2. A `NameBody` command: name filter (AR-0034), length limits; the name is stored as a galaxy change and shown to everyone, always alongside the designation.
3. Bodies held or inhabited by an Enclave have a native name and can't be renamed; they show the designation until contact.
4. Naming is optional and can be done any time after the right is earned; the right doesn't pass to others.
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Only the first surveyor can name.
- [ ] Filtered names are rejected.
- [ ] Native-named bodies can't be renamed.

## Test plan

**Automated:**
- Sim and API tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Native names text (AR-0089).

## Notes

Names are player text: sanitize before any prompt (architecture rule 12).
