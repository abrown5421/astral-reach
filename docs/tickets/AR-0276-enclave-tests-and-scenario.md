# AR-0276 — Enclave tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md), [AR-0269](AR-0269-enclave-reactions.md), [AR-0270](AR-0270-npc-wars-and-events.md), [AR-0271](AR-0271-enclave-trade-preferences.md), [AR-0272](AR-0272-spacefaring-enclave-behavior.md), [AR-0273](AR-0273-uplift-program.md), [AR-0274](AR-0274-breakaway-and-heir-state-behavior.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0085](../lore/decisions/0085-uplift.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0276-enclave-tests-and-scenario` |
| PR | |

## Context

Enclave behavior must be deterministic across catch-up.

## Requirements

1. Catch-up equivalence over weeks.
2. Uplift rules.
3. An `uplift` scenario.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `uplift`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
