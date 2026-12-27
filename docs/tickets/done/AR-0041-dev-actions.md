# AR-0041 — Dev actions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | M |
| Depends on | [AR-0039](AR-0039-dev-tools-guard.md), [AR-0009](AR-0009-command-framework.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools |
| Branch | `feat-ar-0041-dev-actions` |
| PR | [#40](https://github.com/abrown5421/astral-reach/pull/40) |

## Context

Debug actions like granting materials or revealing the map change state, but they aren't player commands. They need their own channel that production never accepts.

## Requirements

1. In `packages/sim`, a separate **dev action** union and registry with the same handler shape as commands (AR-0009), kept apart from player commands so it can't be sent through the command path.
2. `POST /api/dev/galaxies/:id/actions`: validate, load, advance to now, apply the dev action, save, respond with the view and events (the same flow as AR-0020).
3. Dev actions produce a `dev` event so their effects are visible in reports during testing.
4. Provide one built-in dev action to prove the flow (for example, set a Commander's field in a stand-in test part); later epics add real ones: grant materials (E15), reveal the map (E13), and others.
5. Every route here sits under `/api/dev/` behind the dev tools guard (AR-0039).

## Acceptance criteria

- [x] A dev action changes state through the endpoint.
- [x] Sending a dev action to the normal command path is a validation error.
- [x] With dev tools off, the endpoint is 404.

## Test plan

**Automated:**
- Sim tests for the registry; API tests for the endpoint and the separation from commands.

**Manual:**
- Postman: run the built-in dev action and read the result.

## Out of scope

- Real debug actions (their epics).

## Notes

The sim gains a general action framework (`actions/`) with channels; `dev` is the first, and AR-0037 adds `system` for account lifecycle changes. Commands and actions share one handler runner, and the API shares one galaxy write loop (`writeGalaxy`). The `dev` event concerns the Commander who sent the action, so it shows in their events.


Dev actions are also scenario steps (AR-0042), so scenarios can set up states quickly.
