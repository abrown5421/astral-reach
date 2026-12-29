# 0118 — Visual identity: Cold Steel

Status: Accepted, amended by [0120](0120-account-menu-and-insignia.md) (the pre-game bar: an account menu, no row of links) and [0123](0123-living-sign-in-backdrop.md) (motion: the sign-in backdrop moves slowly)
Date: 2026-12-28
Area: Technical, Design
Amends: [0092](0092-web-client-conventions.md) (its visual direction: color reserved for meaning, now within the Cold Steel system)

## Context
0092 set a calm, dark ship's-console look but no identity of its own, and the pre-game screens read as generic. The developer supplied an emblem, a color system ("Astral Reach — Cold Steel", Visual Design Standard v1.0) and a typography standard (v1.0), and settled the rest in a design round on 2026-12-28. Tracked as the E05 design tickets [AR-0377](../../tickets/done/AR-0377-cold-steel-tokens-and-fonts.md) to AR-0381.

## Decision
- **Principles.** Steel is identity; silver is information; gold is significance; darkness is atmosphere; light is earned. The interface should look manufactured, not illustrated, and stay recognizable with all gold removed.
- **Color.** The Cold Steel scales (steel, vacuum, imperial gold, operational signals, Nutrillium) are the only colors, exposed as semantic tokens. Silver (Steel 300) is the default interactive color; gold is limited to about 5–10% of the screen: milestones, A.R.I. seals, exceptional actions, rare discoveries. Gold means valuable; amber means caution.
  - **A.R.I.** (the Astral Reach Institute) is gold, including on the map. The command interface itself stays neutral silver, so it doesn't imply loyalty: a Commander who defects keeps the same interface.
  - **Nutrillium** of every grade (NT-1 to NT-9) uses the icy Nutrillium spectrum; each grade is labeled by its name.
  - **Favor Tiers** use a seven-step scale on the signal colors, Hated (red) to Loved (ice).
  - **Accessibility comes first** (0092): control outlines use Steel 500, not the standard's Steel 600/700, to keep 3:1 on every surface; Steel 500 text is for large or nonessential text only.
- **Typography.** Orbitron (game title, A.R.I. identity, major milestones), Oxanium (menus, headings, navigation, buttons, resource titles and values), IBM Plex Sans (narrative, diplomacy, descriptions, tooltips, settings), IBM Plex Mono (coordinates, identifiers, research, genetics and transaction data). Self-hosted under the SIL Open Font License; the Plex "mobile body" role waits for phone support (0092).
- **The emblem** is the game's logo and A.R.I.'s seal: the favicon, the pre-game bar, the sign-in pages, and A.R.I. communications.
- **The design round:**
  - **Shape:** clipped corners on important panels; ordinary cards stay square.
  - **Detailing:** engineered: thin dividers, small gold registration marks, occasional hatch marks and corner brackets.
  - **Motion:** calm: short transitions; strong glows only for earned moments (a jump drive activation, a milestone, an A.R.I. notice). Reduced motion turns it off.
  - **Case:** headings, navigation, buttons and labels in tracked uppercase; body text in sentence case.
  - **Icons:** thin engineered lines, drawn in-house as SVG, always beside text.
  - **Voice:** hybrid: plain words on controls ("Sign in", "Create account"), in-world voice in headings and flavor ("Commander authentication").
  - **A.R.I. communications:** official dispatches: the emblem as a gold seal, an A.R.I. heading, a reference number, and a "Response required" line when it applies.
  - **Before a galaxy:** a slim steel bar with the emblem and wordmark; the sign-in and sign-up pages carry the emblem themselves, in a split layout over a starfield drawn in code, with the tagline "Explore • Expand • Endure".
- **The style guide** is [docs/procedures/visual-standard.md](../../procedures/visual-standard.md); the tokens live in `apps/web/src/styles/tokens.css`.

## Alternatives considered
- **Keep 0092's neutral look:** readable but generic; the game had no identity before a galaxy.
- **A gold-led brand:** the emblem is rich gold, but gold everywhere would make nothing feel important.
- **Fonts from a font service:** a third-party request on every page and a content security policy exception.

## Consequences
- Every screen restyles through tokens; components never use raw colors.
- New UI follows the style guide; new color uses go through semantic tokens.
- Command depths (how much one screen shows) are a separate decision.
