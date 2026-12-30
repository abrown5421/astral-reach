# AR-0099 — Galaxy screens

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0093](AR-0093-begin-expedition.md), [AR-0095](AR-0095-invite-codes.md), [AR-0053](AR-0053-routing-and-app-frame.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0096](../../lore/decisions/0096-lifecycle-details.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0099-galaxy-screens` |
| PR | [#153](https://github.com/abrown5421/astral-reach/pull/153) |

## Context

Players need to begin an expedition, join a friend, and see their galaxies.

## Requirements

1. "Begin Expedition" screen: what's about to happen (in-world framing), the requirements still missing (for example verify your email), and the button.
2. Join by code: enter a code, see the galaxy's name and room, and confirm.
3. "My galaxies": each galaxy's name, status (enrolling or closed), Commander count, and a link into the HUD.
4. Invite codes panel inside the HUD for enrolling galaxies: create, copy, revoke.
5. Meets the accessibility baseline (0092).

## Acceptance criteria

- [x] Each flow works end to end locally.
- [x] Missing requirements are explained with a link to fix them.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser: begin an expedition, create a code, join with a second account in another browser profile.

## Out of scope

- The opening arc itself (E17).

## Notes

Seeds never appear in the UI.

Built with: Built with: three new routes feed the screens. `GET /api/expeditions/requirements` answers `{missing}`: the account's own requirements (`missingRequirements`, shared with Begin Expedition's refusals) plus `ALREADY_IN_ENROLLING_GALAXY` when every enrolling galaxy with room already holds the account's Commander; it only reads, so galaxies due to close are closed by the next Begin Expedition. `GET /api/galaxies` lists the account's galaxies newest joined first from the store's summary projection (a new `galaxyIds` filter); a galaxy stored before enrollments existed is loaded and migrated instead, and a linked galaxy that no longer exists is left out. `POST /api/expeditions/join/preview` shows the galaxy a code names (name, status, Commanders of 25, whether the account is in it) without joining; it counts as an invite code attempt, like joining. Web: My galaxies now lists name (linking into the HUD), status, Commanders and joined date, with Begin Expedition and Join by code links (also in the empty state). Begin Expedition explains the opening in canon terms (cryosleep, Expedition Vessel, Arrival System, a shared galaxy of up to 25), lists each missing requirement as a notice with its fix (your account page; reload to review the Terms; join by code) and holds the button until none remain. Join by code looks the galaxy up, then confirms; a refusal for a requirement shows the same notice. The Bridge gains an "Invite codes" Detail view: create (up to the cap), copy to the clipboard, revoke after confirming; a closed galaxy says its codes no longer work. Walk: Playwright with two browser contexts against the local API: the host begins an expedition and creates a code, the friend previews it typed loosely (Morion Cloud, 13 of 25) and joins the same galaxy, My galaxies lists it, the host's Begin Expedition then explains `ALREADY_IN_ENROLLING_GALAXY`, and after a revoke the friend's preview is refused. Postman Galaxy → Galaxy screens passed.
