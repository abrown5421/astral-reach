# AR-0392 — Notice action alignment

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | AR-0382 |
| Canon | [0118](../../lore/decisions/0118-cold-steel-visual-identity.md) |
| Branch | `fix-ar-0392-notice-action-alignment` |
| PR | [#103](https://github.com/abrown5421/astral-reach/pull/103) |

## Context

The email warning's "Send a new link" button sits inline at the end of its sentence, so it floats in the middle of the notice instead of lining up with the notice's right edge.

## Requirements

1. A Notice can take an action (a button), placed at its right edge and centered vertically.
2. The email warning puts "Send a new link" in that slot.
3. A notice with only a title (most toasts) centers its icon, title and dismiss button on one line, so the text isn't pushed to the top (added from the developer's review).

## Acceptance criteria

- [x] The email warning's button lines up with the notice's right edge at desktop widths.

## Test plan

**Automated:**
- A Notice test for the action slot.

**Manual:**
- Screenshots of the email warning at 1440 and 2560 px.

## Out of scope

- Other notices' copy.

## Notes

Built with: `Notice` takes an `action` (a button) shown at its right edge and centered vertically; the email warning's "Send a new link" uses it instead of sitting inline after the sentence. A notice with only a title (most toasts) centers its icon, title and dismiss button on one line, and the dismiss button no longer adds height. Notices stay on one row (the app is desktop-only, 1280 px and wider).
