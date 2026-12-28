# AR-0386 — Insignia renderer

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Done |
| Size | M |
| Depends on | AR-0383, AR-0384 |
| Canon | [0120](../../lore/decisions/0120-account-menu-and-insignia.md), [0118](../../lore/decisions/0118-cold-steel-visual-identity.md) |
| Branch | `feat-ar-0386-insignia-renderer` |
| PR | [#98](https://github.com/abrown5421/astral-reach/pull/98) |

## Context

Every part in the catalog needs a drawing, and every place that shows a player needs one component that draws their Insignia at any size.

## Requirements

1. An `Insignia` component draws an Insignia as SVG from its layers, at sizes from 24 to 256 px, with colors from palette tokens.
2. Without an Insignia it draws the initials form, so the account menu's Avatar (AR-0383) becomes this component.
3. Each frame, field and symbol in the starter catalog has a drawing; small sizes drop fine detail so the Insignia stays legible.
4. It's decorative beside a name and labelled ("Insignia of …") when it stands alone.
5. The gallery shows every part and the sizes.

## Acceptance criteria

- [x] Every catalog part draws, and the account menu shows the saved Insignia.

## Test plan

**Automated:**
- Render tests for every part and the initials fallback; a test that no drawing uses a raw color.

**Manual:**
- Gallery screenshots at 24, 48 and 160 px.

## Out of scope

- The builder (AR-0387).

## Notes

Built with: `Insignia` (`apps/web/src/brand/Insignia.tsx`) draws a saved Insignia as SVG on a 100 × 100 grid: the field color clipped to the frame's shape, the field pattern, the frame's edge, then the symbol. Every frame, field and symbol in the starter catalog has a drawing in `insignia-parts.tsx`; colors are palette tokens painted as `var(--name)`. Below 40 px the field pattern and the double disc's inner ring drop out and the edge thickens. Without a saved Insignia it draws the initials form. The account menu now shows the saved Insignia, and the gallery has an Insignia section with every part and the sizes 24 to 256 px.
