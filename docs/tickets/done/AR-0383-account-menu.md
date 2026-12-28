# AR-0383 — Account menu

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0379](AR-0379-emblem-and-pre-game-bar.md), AR-0382 |
| Canon | [0120](../../lore/decisions/0120-account-menu-and-insignia.md), [0118](../../lore/decisions/0118-cold-steel-visual-identity.md) |
| Branch | `feat-ar-0383-account-menu` |
| PR | [#95](https://github.com/abrown5421/astral-reach/pull/95) |

## Context

The pre-game bar is a running row of links, and more account sections are coming. 0120 replaces the row with one control at the right of the bar: a Sign in button when signed out, and the player's Insignia, opening a sidebar, when signed in.

## Requirements

1. The bar shows the emblem and wordmark (linking home) at the left and nothing else but one control at the right ([0120](../../lore/decisions/0120-account-menu-and-insignia.md)). The My galaxies and Account links and the plain Sign out leave the bar.
2. **Signed out** (`PublicFrame` pages such as reset-password): a primary **Sign in** button linking to the sign-in page.
3. **Signed in:** an `Avatar` button showing the Insignia's initials form: up to two letters from the display name (first letters of the first two words, or the first two letters of a single word), silver on a dark steel disc with a thin gold ring, all from tokens. Its accessible name is "Account menu", with `aria-expanded` and `aria-controls`.
4. The button opens a **sidebar** from the right, as a new `Sidebar` UI part (a modal dialog: focus moves in and is trapped; Escape, the backdrop and following a link close it; focus returns to the button; reduced motion turns off the slide). It holds a larger Avatar and the display name, links to **My galaxies** and **Account** (the current one marked with `aria-current`), and **Sign out** as a danger button at the bottom.
5. In the HUD top bar, the same account menu replaces the "My galaxies" link.
6. The gallery shows the Sidebar and the Avatar; the web README and the style guide describe the account menu.

## Acceptance criteria

- [x] Signed out, the reset-password page shows a Sign in button that goes to sign-in.
- [x] Signed in, the bar shows only the brand and the Avatar; the sidebar opens with My galaxies, Account and a red Sign out, and closes with Escape, the backdrop or a link.
- [x] The HUD top bar opens the same sidebar instead of linking to My galaxies.
- [x] Signing out from the sidebar ends the session as before.

## Test plan

**Automated:**
- Unit tests for the initials (one word, two words, extra spaces, non-Latin letters, emoji skipped).
- Component tests for the Sidebar: opening, focus trap, Escape, backdrop, focus returned.
- App tests for the bar signed in and signed out, and for the HUD's account menu.
- Update `hud.spec.ts` or the e2e tests that used the bar's links.

**Manual:**
- Headless walk: sign in, open the menu, go to Account, open it again, sign out; open a galaxy and use the menu from the HUD. Screenshots of the bar and the open sidebar.

## Out of scope

- Insignia parts and the builder (E38): the Avatar shows only initials here.

## Notes

Part of the account menu and Insignia design round of 2026-12-28. The Avatar component becomes the Insignia renderer's initials fallback in AR-0386.

Built with: The bar holds only the brand and the account menu (0120). Signed out, a primary Sign in link (new `ButtonLink`). Signed in, an initials Insignia (`brand/Avatar.tsx`: up to two letters, silver on a steel disc with a gold ring) opens a new `Sidebar` UI part from the right: the name, My galaxies, Account (current page marked), and a danger Sign out pinned to the bottom. The HUD top bar uses the same menu in place of its "My galaxies" link. Walked by mouse and keyboard (Tab, Enter, Escape, focus returned).
