# AR-0271 — Enclave trade preferences

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md) |
| Canon | [0077](../lore/decisions/0077-trade.md), [0102](../lore/decisions/0102-the-nutrillium-ladder.md), [0095](../lore/decisions/0095-life-generation.md) |
| Branch | `feat-ar-0271-enclave-trade-preferences` |
| PR | |

## Context

Archetypes prize particular goods, including the lower Nutrillium behaviors.

## Requirements

1. Per-archetype value multipliers (e.g. Bloom for Symbiotic Biosphere cultures, Rift for militarist powers).
2. Numbers are provisional entries in the tuning module tagged **Q104** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Preferences shape offers.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
