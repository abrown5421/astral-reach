# AR-0009 — Command framework

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | M |
| Depends on | [AR-0007](AR-0007-galaxy-state-model.md) |
| Canon | [0006](../../lore/decisions/0006-tech-stack.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 2, 3, 8 |
| Branch | `feat-ar-0009-command-framework` |
| PR | [#11](https://github.com/abrown5421/astral-reach/pull/11) |

## Context

State changes only through commands: Zod-validated objects sent by the UI and applied by the sim. Every feature adds commands to this framework.

## Requirements

1. Define a command registry: each command has a Zod schema (a discriminated union on `type`) and a handler.
2. Handler signature: `(state, command, context) → { state, events } | rejection`, where `context` carries `now` (passed in), the acting Commander's ID and the RNG stream for this command.
3. Provide `applyCommand(state, rawCommand, context)`: validates with Zod, runs the handler, and returns the new state and events or a **typed rejection** (validation error, not allowed, not found and so on).
4. Handlers never mutate the input state.
5. Define a typed **event** record (kind, data, game and real time, the Commander it concerns) returned by commands and, later, by timers. Events feed readouts, reports, warnings and text.
6. Add a test command that proves the flow, kept in tests.
7. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] An invalid command returns a validation rejection and leaves the state unchanged.
- [x] A valid test command returns a new state plus events; the old state is unchanged.
- [x] The same state, command and context always give the same result.
- [x] Command and event types come from `z.infer`.

## Test plan

**Automated:**
- Validation, rejection, purity and determinism tests.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- `advanceTo` before applying a command (the API calls it first; the timer engine is AR-0010).
- Real game commands (later epics).

## Notes

Rejections are data, not exceptions, so the API can return them as normal responses.
