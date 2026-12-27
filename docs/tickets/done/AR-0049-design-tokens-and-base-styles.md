# AR-0049 — Design tokens and base styles

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0048](AR-0048-web-app-setup.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0049-design-tokens-and-base-styles` |
| PR | [#51](https://github.com/abrown5421/astral-reach/pull/51) |

## Context

The calm, dark ship's-console look (0092) starts with shared tokens every component uses.

## Requirements

1. CSS variables for color (background layers, text, borders, and meaning colors: danger, warning, success, A.R.I., favor tiers), spacing, type scale, radii, shadows and motion durations.
2. A global stylesheet: base typography (system font stack), dark theme, visible focus rings, and a reduced-motion rule that removes non-essential animation.
3. CSS Modules for component styles, using only tokens (no raw colors in components; a lint rule or review checklist enforces it).
4. A token reference page in the dev build showing colors with their contrast ratios.
5. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Text and key UI colors meet WCAG AA on their backgrounds (checked by a small test over the token pairs).
- [x] Focus is visible everywhere.
- [x] Reduced motion disables animations.

## Test plan

**Automated:**
- A contrast test over declared token pairs.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- A light theme (not planned).

## Notes

Meaning colors are always paired with an icon or label (no color-only meaning).

Built with: the tokens live only in `tokens.css`; `contrast.ts` reads them from its text and declares the pairs (text and meaning colors on all four surfaces at 4.5:1, text on filled controls, outlines and the focus ring at 3:1). The enforcement is a test, not a lint rule: `styles.test.ts` fails on raw colors in component styles or `.tsx` and on a removed focus outline. The token page is at `/dev/tokens`, built only into dev builds.
