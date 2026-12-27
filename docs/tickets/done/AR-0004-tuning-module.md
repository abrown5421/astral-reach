# AR-0004 — Tuning module

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | S |
| Depends on | none |
| Canon | [0090](../../lore/decisions/0090-ticket-writing-process.md) (T2), [CLAUDE.md](../../../CLAUDE.md) architecture rule 8 |
| Branch | `feat-ar-0004-tuning-module` |
| PR | [#5](https://github.com/abrown5421/astral-reach/pull/5) |

## Context

Most numbers are still open questions. Tickets use provisional starting values kept in one tuning module, each tagged with its numbers question, so playtesting can change them in one place (E36).

## Requirements

1. Create a tuning module in `packages/sim`: a typed registry of named values grouped by area (for example `tuning.travel.jumpCooldown`).
2. Each entry records its value, its unit (including game-time durations from AR-0003 where relevant), a short description and the **numbers question** it belongs to (for example `Q112`), or `settled` with a decision link once decided.
3. Values are validated by Zod schemas when the module loads.
4. Values are read-only at runtime; rules read them through the registry, never as scattered literals.
5. Provide a way to list all entries for one question (for E36 tuning tickets and the debug panel later).
6. Seed the registry with one example entry and its test; real entries arrive with the tickets that need them.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] An entry without a question tag or `settled` marker fails a test.
- [x] Invalid values fail Zod validation in a test.
- [x] Entries can be listed by question.
- [x] The registry can't be mutated at runtime.

## Test plan

**Automated:**
- Tests for tagging, validation, listing and immutability.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Changing values per galaxy or at runtime (not planned; tuning is per generator or rules version).
- Real game values (added by later tickets).

## Notes

Whether a changed value affects existing galaxies follows the versioning rules: values that change generation belong to the generator version (AR-0006).
