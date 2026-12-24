# Scenarios

Save states scripted as a seed, commands and time skips ([0051](../docs/lore/decisions/0051-dev-workflow-and-testing.md)). Generation is deterministic and state changes only through commands and actions, so a scenario always rebuilds the same galaxy. Building a feature includes writing a scenario that reaches it (extend one here or add your own).

- **Run in CI:** the sim's library test ([library.test.ts](../packages/sim/src/scenarios/library.test.ts), AR-0046) runs every file here through the runner, expectations included. A scenario that stops loading fails the build.
- **Load locally:** `POST /api/dev/scenarios/:name/load` rebuilds it in the local database (AR-0043), with a dev account for each Commander.
- **Format and runner:** `packages/sim/src/scenarios/` (AR-0042).

## Naming

One scenario per file, named `<name>.json`. The `name` inside must match the file name: lowercase words joined by hyphens, saying where the scenario leaves you (`fresh-start`, `first-jump-ready`). Every scenario needs its own `seed`, since the galaxy ID comes from the seed and loading a scenario replaces the galaxy with that ID.

## Format

```json
{
  "schemaVersion": 1,
  "generatorVersion": 1,
  "name": "fresh-start",
  "description": "What it sets up and which feature it reaches.",
  "seed": "fresh-start",
  "steps": [{ "step": "add-commander", "label": "a" }]
}
```

A scenario has no start time: it starts wherever it's loaded (the server's time locally, a fixed time in tests), and every step is relative to that. Time advances, resolving timers, before each step and after the last one.

| Step            | Fields                                        | What it does                                                                                                                                                                                              |
| --------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add-commander` | `label`                                       | Adds a Commander, `commander-<label>`, at the current time. Later steps refer to it by its label.                                                                                                         |
| `command`       | `as`, `command`, optional `expectRejection`   | Runs a player command (the same body the API takes) as a labeled Commander. With `expectRejection` (`CONFLICT`, `NOT_FOUND`, …) it must be rejected with that code, and the scenario carries on.          |
| `skip`          | `by`                                          | Moves time forward: `{ "game": { "hours": 6 } }` or `{ "real": { "days": 1 } }`, the same shape as the dev clock's skip.                                                                                  |
| `dev-action`    | `action`, optional `as` and `expectRejection` | Runs a dev action (`{ "type": "add-dev-note", … }`), sent by a labeled Commander or by no one.                                                                                                            |
| `expect`        | `view` (with `as`), `state`, or both          | Checks a Commander's view or the raw galaxy state. Objects need only the keys you give; arrays must match item for item; anything else must be equal. A failure names the step and the path that differs. |

Keep step types few: a new one needs a reason, since every step must stay deterministic. When the format changes, its version goes up with a migration (AR-0005), so old files still load.
