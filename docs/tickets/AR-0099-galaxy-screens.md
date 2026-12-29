# AR-0099 — Galaxy screens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0093](done/AR-0093-begin-expedition.md), [AR-0095](done/AR-0095-invite-codes.md), [AR-0053](done/AR-0053-routing-and-app-frame.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0096](../lore/decisions/0096-lifecycle-details.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0099-galaxy-screens` |
| PR | |

## Context

Players need to begin an expedition, join a friend, and see their galaxies.

## Requirements

1. "Begin Expedition" screen: what's about to happen (in-world framing), the requirements still missing (for example verify your email), and the button.
2. Join by code: enter a code, see the galaxy's name and room, and confirm.
3. "My galaxies": each galaxy's name, status (enrolling or closed), Commander count, and a link into the HUD.
4. Invite codes panel inside the HUD for enrolling galaxies: create, copy, revoke.
5. Meets the accessibility baseline (0092).

## Acceptance criteria

- [ ] Each flow works end to end locally.
- [ ] Missing requirements are explained with a link to fix them.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser: begin an expedition, create a code, join with a second account in another browser profile.

## Out of scope

- The opening arc itself (E17).

## Notes

Seeds never appear in the UI.
