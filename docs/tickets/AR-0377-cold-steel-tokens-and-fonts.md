# AR-0377 — Cold Steel tokens and fonts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0049](done/AR-0049-design-tokens-and-base-styles.md) |
| Canon | [0092](../lore/decisions/0092-web-client-conventions.md); the visual identity decision this ticket records |
| Branch | `feat-ar-0377-cold-steel-tokens-and-fonts` |
| PR | — |

## Context

The web app's look is generic. The developer supplied a visual identity: the Cold Steel color system, a typography standard (Orbitron, Oxanium, IBM Plex Sans, IBM Plex Mono) and the emblem. A design round (2026-12-28) settled the rest: clipped corners on important panels, engineered detailing, calm motion, tracked uppercase headings, thin-line icons, hybrid voice, official A.R.I. dispatches, a slim pre-game bar, split sign-in pages over a drawn starfield with the tagline "Explore • Expand • Endure". This ticket records it and lays the token foundation every later ticket uses.

## Requirements

1. A decision record for the visual identity, refining 0092's visual direction: the palette's roles (steel is identity, silver is information, gold is significance at about 5–10%, darkness is atmosphere), the typography roles, where the emblem is used, and the design round's choices. A.R.I. is the Astral Reach Institute (glossary) and its color is gold; Nutrillium of every grade uses the NT spectrum.
2. A style guide (`docs/procedures/visual-standard.md`) with the tokens, typography roles and do/avoid rules, written for whoever builds UI.
3. `tokens.css` holds the Cold Steel scales (steel, vacuum, gold, signal, NT) and semantic tokens; components keep using semantic tokens only. Favor Tiers get a scale derived from the signal colors.
4. The four fonts are self-hosted as WOFF2 (converted from the developer's files, OFL licensed, license included), with font tokens for display, interface, body and data roles.
5. Every declared contrast pair still meets WCAG AA (0092); the contrast check resolves tokens defined through other tokens.
6. The dev tokens page shows the new scales and type roles.

## Acceptance criteria

- [ ] The app renders in Cold Steel colors and the new fonts, with no raw colors in components.
- [ ] The contrast tests pass with the new pairs.
- [ ] The fonts load from the app's own address (no third-party requests).

## Test plan

**Automated:**
- Contrast pairs for every text, border and focus token on every surface; token resolution through `var()`.

**Manual:**
- Open the dev tokens page and the sign-in page in a browser; check fonts and colors.

## Out of scope

- Component shapes and new layouts (AR-0378 – AR-0381).

## Notes

Fonts from the developer's files: Orbitron, Oxanium and IBM Plex Sans (variable), IBM Plex Mono Regular.
