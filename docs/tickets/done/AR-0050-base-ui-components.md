# AR-0050 — Base UI components

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0049](AR-0049-design-tokens-and-base-styles.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md), [0001](../../lore/decisions/0001-browser-2d-client.md) |
| Branch | `feat-ar-0050-base-ui-components` |
| PR | [#52](https://github.com/abrown5421/astral-reach/pull/52) |

## Context

Every screen is built from the same small set of components.

## Requirements

1. Components: Button (variants and disabled and busy states), text and number fields with labels and errors, select, checkbox, Panel, Tabs, confirm Dialog (focus trapped, Escape closes), Notice and Toast, Table, and Loading, Empty and Error states.
2. Each component is keyboard usable, labeled for screen readers, and styled with tokens.
3. A component gallery page in the dev build.
4. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Each component has a test covering keyboard use and labels.
- [x] The dialog traps focus and returns it on close.
- [x] The gallery shows every component and state.

## Test plan

**Automated:**
- Component tests with React Testing Library.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Game-specific widgets (AR-0051).

## Notes

Keep the set small; add components only when two screens need the same thing.

Built with: no new dependencies. The dialog is a portal with `role="alertdialog"`, Cancel focused first, Tab wrapping, Escape cancelling and focus returned to the opener. A busy button stays focusable (`aria-disabled`, `aria-busy`). Notices and toasts state their tone in words with their own icon; danger ones are alerts and danger toasts stay until dismissed. Small inline icons (`Icon`) draw in `currentColor`. The gallery is at `/dev/gallery`, built only into dev builds. Component tests now rely on React Testing Library's own cleanup (Vitest `globals: true`): the setup file from AR-0048 imported a separate copy of the library, so its cleanup never unmounted anything.
