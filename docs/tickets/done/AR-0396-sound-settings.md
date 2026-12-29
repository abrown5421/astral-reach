# AR-0396 — Sound settings

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Done |
| Size | S |
| Depends on | [AR-0394](AR-0394-sound-cue-catalog-and-player.md), [AR-0055](AR-0055-account-screens.md), [AR-0383](AR-0383-account-menu.md) |
| Canon | [0122](../../lore/decisions/0122-sound-effects.md), [0120](../../lore/decisions/0120-account-menu-and-insignia.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0396-sound-settings` |
| PR | [#135](https://github.com/abrown5421/astral-reach/pull/135) |

## Context

Players need to turn sound off and set its volume, from anywhere in the game (0122).

## Requirements

1. The Account page gets a **Sound** section:
   - a "Sound effects" on/off switch;
   - a master volume slider;
   - a slider for each category (Interface, Notifications, Events), each with a "Play a sample" button;
   - a "Reset to defaults" button.
2. The account sidebar (AR-0383) gets a **mute toggle** ("Sound on" / "Sound off"), so sound can be muted pre-game and in the HUD without leaving the page.
3. Changes apply at once and are kept per browser through the settings hook (AR-0394). The section says that the settings belong to this browser.
4. Sliders are native range inputs with visible labels and values (percent), and work from the keyboard (0092).

## Acceptance criteria

- [x] Muting from the sidebar or the Account page silences every cue, and the setting survives a reload.
- [x] Each slider changes the volume of its own category only; "Play a sample" plays a cue from that category at the new volume.
- [x] "Reset to defaults" restores on, 60% master, and 100% for each category.
- [x] Every control is reachable and usable from the keyboard.

## Test plan

**Automated:**
- Component tests for the section and the sidebar toggle: changing each control updates the stored settings; reset restores the defaults.

**Manual:**
- Browser: sign in, open the Account page, change each slider and play samples; mute from the sidebar inside a galaxy, reload, and check it's still muted.

## Out of scope

- Keeping settings on the account across devices (0122 chose per browser).
- Music volume (music is a future topic).

## Notes

If a second screen needs a slider later, promote it to a base UI part (AR-0050's rule).

Built with: The Account page has a Sound section (`account/SoundPanel.tsx`) with a "Sound effects" checkbox, a master slider and one slider per category. The sliders are native range inputs, 0–100% in steps of 5, with a visible percent value. Each category has a "Play a sample" button, and the section has "Reset to defaults" and a note that the settings belong to this browser. The sliders are disabled while sound is off. The account menu has a "Sound on" / "Sound off" toggle (`aria-pressed`), so sound can be muted from the galaxy list, the Account page and the HUD. Both write through the settings hook from AR-0394, so changes apply at once and persist in local storage. The gallery's Sound section shows the panel.
