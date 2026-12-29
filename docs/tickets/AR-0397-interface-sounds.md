# AR-0397 — Interface sounds

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0394](done/AR-0394-sound-cue-catalog-and-player.md), [AR-0050](done/AR-0050-base-ui-components.md), [AR-0052](done/AR-0052-api-client.md) |
| Canon | [0122](../lore/decisions/0122-sound-effects.md) |
| Branch | `feat-ar-0397-interface-sounds` |
| PR | |

## Context

Interface cues play on the player's own actions and on the server's answer to a command (0122). Wiring them into the base UI parts gives every screen, present and future, the same sounds.

## Requirements

1. The base UI parts play Interface cues:
   - `Button` and `ButtonLink` play `ui-click` on press;
   - `Tabs` and `Checkbox` play `ui-toggle` on change;
   - `Dialog`, `ConfirmDialog` and `Sidebar` play `ui-panel-open` and `ui-panel-close`.
2. Each of those parts takes a prop to change or silence its cue (for example `cue={null}`), for controls whose answer will play its own sound.
3. A command sent through the command mutation (`sendCommand`) plays `ui-confirm` when accepted and `ui-error` when rejected or invalid.
   - A map from command type to a more specific cue overrides `ui-confirm`; feature tickets add entries (plotting a course plays `travel-plot-course`, per 0122).
   - A command's submit button doesn't also play `ui-click`.
4. Sign-in and account forms play `ui-error` on a failed submit.

## Acceptance criteria

- [ ] Pressing, toggling, opening and closing play their cues; the silencing prop works.
- [ ] An accepted command plays `ui-confirm` (or its mapped cue), and a rejected one plays `ui-error`, each once.
- [ ] A command's submit button plays only the answer's cue, not a click as well.

## Test plan

**Automated:**
- Component tests with the player mocked: each base part calls `playCue` with the right cue, and not at all when silenced; mutation tests for accepted, rejected and mapped commands.

**Manual:**
- Browser: load a scenario, use the debug panel and HUD controls, and listen for clicks, toggles, panels, and a confirm and an error from a dev command.

## Out of scope

- Notices and game events (AR-0398).

## Notes

Keep the click quiet: `ui-click` plays on almost every press, so its base volume sits below the other cues.
