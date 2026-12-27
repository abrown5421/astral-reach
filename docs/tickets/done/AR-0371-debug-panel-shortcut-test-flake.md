# AR-0371 — Debug panel shortcut test flake

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0061](AR-0061-debug-panel-screen.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `fix-ar-0371-debug-panel-shortcut-test-flake` |
| PR | [#71](https://github.com/abrown5421/astral-reach/pull/71) |

## Context

The debug panel test "opens and closes with the backquote key, but not while typing" failed once in CI ([run 52173782086](https://github.com/abrown5421/astral-reach/actions/runs/52173782086)) and passes locally and on other runs. It presses the backquote key as soon as the corner button appears, but the panel adds its key listener in an effect, which can run after that. On a slow runner the key press comes before the listener exists, so the panel never opens.

## Requirements

1. The test waits until the shortcut works before relying on it, with no fixed delays.
2. The other key presses in the test still check their result synchronously (typing in a field doesn't toggle; backquote closes).

## Acceptance criteria

- [x] The test no longer depends on when the effect runs: it passes when the listener is attached late.
- [x] `npx nx run web:test` passes.

## Test plan

**Automated:**
- Run the test with the listener deliberately attached late (temporarily) and confirm it still passes.

**Manual:**
- None.

## Out of scope

- Other tests.

## Notes

Found while shipping AR-0062.

Built with: the backquote test presses until the panel opens (checking first, so a press never closes it), so a late effect no longer matters; checked by attaching the listener 300 ms late, where the old test fails and the new one passes.
