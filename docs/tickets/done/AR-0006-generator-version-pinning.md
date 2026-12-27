# AR-0006 — Generator version pinning

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | S |
| Depends on | [AR-0002](AR-0002-seed-hierarchy.md), [AR-0005](AR-0005-versioned-documents-and-migrations.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [0004](../../lore/decisions/0004-seeded-generation.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 9 |
| Branch | `feat-ar-0006-generator-version-pinning` |
| PR | [#8](https://github.com/abrown5421/astral-reach/pull/8) |

## Context

Each galaxy keeps generating with the generator version it was created with, so a code change never silently reshapes a live galaxy. Old versions stay available while any galaxy uses them.

## Requirements

1. Define a **generator registry** keyed by generator version; each version bundles the generation entry points (filled in by E07) and the RNG and seed-derivation rules it uses.
2. Provide `generatorFor(version)`, which returns that version or a typed error if it's unknown.
3. Expose the current version for new galaxies as a single constant.
4. Document the rule: any change that alters generated output for a given seed needs a new version; older versions are kept.
5. Add a regression guard: each registered version has a fixture of generated output for a known seed, and a test fails if that output changes.
6. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] A galaxy record's generator version selects the matching generator.
- [x] An unknown version is a typed error.
- [x] Changing a registered version's output fails its fixture test.
- [x] Adding a new version leaves older fixtures passing.

## Test plan

**Automated:**
- Registry lookup tests.
- Fixture regression with a stand-in generator.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Real generators (E07).
- Migrating a galaxy to a newer generator (only by a deliberate, separately ticketed migration).

## Notes

The stand-in generator lives in tests until E07 registers the first real version.
