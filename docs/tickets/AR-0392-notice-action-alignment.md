# AR-0392 — Notice action alignment

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | AR-0382 |
| Canon | [0118](../lore/decisions/0118-cold-steel-visual-identity.md) |
| Branch | `fix-ar-0392-notice-action-alignment` |
| PR | — |

## Context

The email warning's "Send a new link" button sits inline at the end of its sentence, so it floats in the middle of the notice instead of lining up with the notice's right edge.

## Requirements

1. A Notice can take an action (a button), placed at its right edge and centered vertically; on narrow notices it wraps below the text.
2. The email warning puts "Send a new link" in that slot.

## Acceptance criteria

- [ ] The email warning's button lines up with the notice's right edge at desktop widths.

## Test plan

**Automated:**
- A Notice test for the action slot.

**Manual:**
- Screenshots of the email warning at 1440 and 2560 px.

## Out of scope

- Other notices' copy.

## Notes
