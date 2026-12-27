# AR-0050 — Base UI components

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0049](done/AR-0049-design-tokens-and-base-styles.md) |
| Canon | [0092](../lore/decisions/0092-web-client-conventions.md), [0001](../lore/decisions/0001-browser-2d-client.md) |
| Branch | `feat-ar-0050-base-ui-components` |
| PR | |

## Context

Every screen is built from the same small set of components.

## Requirements

1. Components: Button (variants and disabled and busy states), text and number fields with labels and errors, select, checkbox, Panel, Tabs, confirm Dialog (focus trapped, Escape closes), Notice and Toast, Table, and Loading, Empty and Error states.
2. Each component is keyboard usable, labeled for screen readers, and styled with tokens.
3. A component gallery page in the dev build.
4. Meets the accessibility baseline in [0092](../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [ ] Each component has a test covering keyboard use and labels.
- [ ] The dialog traps focus and returns it on close.
- [ ] The gallery shows every component and state.

## Test plan

**Automated:**
- Component tests with React Testing Library.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Game-specific widgets (AR-0051).

## Notes

Keep the set small; add components only when two screens need the same thing.
