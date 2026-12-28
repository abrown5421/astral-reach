# 0120 — The account menu and the Insignia

Status: Accepted (amended by [0121](0121-insignia-unlocks-and-builder.md))
Date: 2026-12-28
Area: Design, Technical
Amends: [0118](0118-cold-steel-visual-identity.md) (its "before a galaxy" bar: no row of links)

## Context
The pre-game bar from [AR-0379](../../tickets/done/AR-0379-emblem-and-pre-game-bar.md) put a row of links (My galaxies, Account) and a plain "Sign out" in the bar. More account sections are coming, and the developer doesn't want the bar to grow into a running row of links. The developer also wants players to customize their avatars. They settled both in a design round on 2026-12-28.

## Decision
- **The bar holds no row of links.** At the left: the emblem and wordmark, linking home. At the right: one control that depends on whether the player is signed in.
  - **Signed out:** a primary **Sign in** button that goes to the sign-in page.
  - **Signed in:** the player's **Insignia** as a round button ("Account menu"). It opens a sidebar from the right with the Insignia, the display name, links to **My galaxies** and **Account**, and **Sign out** as a danger (red) button at the bottom. Escape, a click outside and following a link close it, and focus returns to the button. Reduced motion turns off the slide.
  - **Inside a galaxy** the same button replaces the HUD's "My galaxies" link, so the account is reached the same way everywhere.
  - New account sections become sidebar links, never bar links.
- **The Insignia is the player's avatar.** It belongs to the account, not to a Commander: it's the same in every galaxy and through every succession.
  - **Until a player builds one**, it's the initials of their display name (up to two letters) in silver on a dark steel disc with a thin gold ring.
  - **The insignia builder** layers parts drawn in code as SVG: a frame (shape and edge), a field (a background pattern), a central symbol, colors chosen only from the Cold Steel palette (0118), and an optional **Succession Mark**. There are no uploads and no free text, so nothing needs moderation.
  - **Who sees it:** other Commanders see it wherever they see the player: rosters, chat and encounters. Changes are public (shared-galaxy rule 2).
- **Where parts come from.** Every part has a source:
  - **Starter:** everyone has it.
  - **Earned:** unlocked through play, such as milestones or rare discoveries. It's kept on the account for good, whichever galaxy earned it.
  - **Store:** reserved. No part is sold until monetization is decided (Q109, [0008](0008-monetization-principles.md)).
  - **Cosmetic only:** parts are purely cosmetic. No rule reads an Insignia, so nothing about it is an advantage (shared-galaxy rule 6).
- **The Succession Mark** is an optional layer showing the player's line of Commanders in one galaxy ([0015](0015-succession-of-command.md)).
  - **What it shows:** one element per past Commander in that line, in a style the player picks, such as stars on a banner, leaves on a branch, or notches on the rim. The player chooses which of their Commanders' lines it shows.
  - **Display cap:** up to 12 elements. Beyond that, the last element carries the count.
  - **Where the count lives:** the account keeps it, updated in the same request as a succession and recomputable from the galaxy. Drawing it costs no more than any other layer.
  - **Leaving a galaxy:** if the player leaves the galaxy or it ends, the mark keeps its last count as a record of the line.
- **Storage.** The Insignia is a small versioned document on the account: part IDs and palette color names, validated with Zod against the part catalog (architecture rules 8 and 9). A part that's later retired falls back to its layer's default.

## Alternatives considered
- **A row of links in the bar (AR-0379):** it fills up as account sections arrive.
- **Uploaded images:** needs file storage, moderation and a content security policy change, for a portfolio project with no paid services (0091).
- **Styled initials only:** too little to customize.
- **A portrait gallery:** needs commissioned artwork for every portrait.
- **One avatar per Commander:** Commanders change through succession; the Succession Mark keeps the line on the player's one Insignia instead.

## Consequences
- The pre-game bar and the HUD top bar share one account menu.
- Insignia work is epic E38. Earned parts wait on the milestone engine (E11), the Succession Mark on succession (E23), and showing Insignias in chat on E25.
