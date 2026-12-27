# AR-0005 — Versioned documents and migrations

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | none |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 8–9 |
| Branch | `feat-ar-0005-versioned-documents-and-migrations` |
| PR | [#6](https://github.com/abrown5421/astral-reach/pull/6) |

## Context

Everything stored records its schema version and generator version, and format changes ship with a migration. The mechanism has to exist before the first stored format.

## Requirements

1. Define a base Zod schema for stored documents with `schemaVersion` (integer) and `generatorVersion` (string or integer) fields; document types extend it.
2. Implement a **migration registry**: for each document type, pure functions migrating version N to N+1.
3. Provide `migrate(doc)` that validates the input, applies migrations in order up to the current version, validates the result against the current schema and returns it, or returns a typed error.
4. Migrations are pure and deterministic; they never read the clock or random sources.
5. A test fails if a document type's current version has no migration path from every earlier registered version.
6. Types come from `z.infer`; there are no hand-written duplicate types.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] A sample document type with versions 1–3 migrates from 1 and 2 to 3 in tests.
- [x] A document with an unknown or future version is rejected with a typed error.
- [x] A gap in the migration chain fails the completeness test.
- [x] Invalid data fails validation before and after migration.

## Test plan

**Automated:**
- Migration chain tests on a sample type.
- Completeness test.
- Rejection tests for unknown versions and invalid data.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Running migrations against MongoDB (E02).
- Generator versions themselves (AR-0006).

## Notes

Keep the sample document type in tests only, not in the shipped schema list.
