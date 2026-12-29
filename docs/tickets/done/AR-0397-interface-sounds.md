# AR-0397 — Interface sounds

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Done |
| Size | S |
| Depends on | [AR-0394](AR-0394-sound-cue-catalog-and-player.md), [AR-0050](AR-0050-base-ui-components.md), [AR-0052](AR-0052-api-client.md) |
| Canon | [0122](../../lore/decisions/0122-sound-effects.md) |
| Branch | `feat-ar-0397-interface-sounds` |
| PR | [#136](https://github.com/abrown5421/astral-reach/pull/136) |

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

- [x] Pressing, toggling, opening and closing play their cues; the silencing prop works.
- [x] An accepted command plays `ui-confirm` (or its mapped cue), and a rejected one plays `ui-error`, each once.
- [x] A command's submit button plays only the answer's cue, not a click as well.

## Test plan

**Automated:**
- Component tests with the player mocked: each base part calls `playCue` with the right cue, and not at all when silenced; mutation tests for accepted, rejected and mapped commands.

**Manual:**
- Browser: load a scenario, use the debug panel and HUD controls, and listen for clicks, toggles, panels, and a confirm and an error from a dev command.

## Out of scope

- Notices and game events (AR-0398).

## Notes

Keep the click quiet: `ui-click` plays on almost every press, so its base volume sits below the other cues.

Built with: `ui/cues.ts` holds the shared pieces: the `cue` prop type, `playPartCue`, and `usePanelCues`. `usePanelCues` keeps the previous open state in a ref, so StrictMode's repeated effects play nothing twice. `Button` and `ButtonLink` click, while `Tabs` (on choosing another tab) and `Checkbox` (after its change, so turning sound on is heard) toggle. `Dialog`, `ConfirmDialog` and `Sidebar` take `cues` (open and close, or `null`) through `useModal`; their own buttons are silent because the close cue answers them. `app/sound-middleware.ts` listens to the store: a rejected mutation plays `ui-error`, and an accepted `sendCommand` plays `ui-confirm`, or its type's entry in `COMMAND_CUES` (empty for now; PlotCourse adds `travel-plot-course`). Forms play `ui-error` when their own checks fail, and the middleware covers the server's refusals. The dev note's submit button, the sound samples and the mute toggle set their own cues. The unlock notice opens with `progress-unlock` (0122: "something new unlocks").
