# AR-0396 — Sound settings

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0394](done/AR-0394-sound-cue-catalog-and-player.md), [AR-0055](done/AR-0055-account-screens.md), [AR-0383](done/AR-0383-account-menu.md) |
| Canon | [0122](../lore/decisions/0122-sound-effects.md), [0120](../lore/decisions/0120-account-menu-and-insignia.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0396-sound-settings` |
| PR | |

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

- [ ] Muting from the sidebar or the Account page silences every cue, and the setting survives a reload.
- [ ] Each slider changes the volume of its own category only; "Play a sample" plays a cue from that category at the new volume.
- [ ] "Reset to defaults" restores on, 60% master, and 100% for each category.
- [ ] Every control is reachable and usable from the keyboard.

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
