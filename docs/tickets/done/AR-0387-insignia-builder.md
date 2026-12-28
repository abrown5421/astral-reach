# AR-0387 — Insignia builder

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Done |
| Size | M |
| Depends on | AR-0385, AR-0386 |
| Canon | [0120](../../lore/decisions/0120-account-menu-and-insignia.md) |
| Branch | `feat-ar-0387-insignia-builder` |
| PR | [#99](https://github.com/abrown5421/astral-reach/pull/99) |

## Context

Players build their Insignia on the Account page (0120).

## Requirements

1. An **Insignia** section on the Account page: a large live preview and one picker per layer (frame, field, symbol, colors), each showing the parts as small drawings.
2. Earned parts the player doesn't own show locked, with how they're earned; store parts don't show until any exist.
3. Save sends `PUT /api/me/insignia`; "Use initials" returns to the initials form; leaving with unsaved changes asks first.
4. The pickers work from the keyboard and announce the selected part.

## Acceptance criteria

- [x] A player builds, saves and reloads an Insignia, sees it in the account menu, and can return to initials.

## Test plan

**Automated:**
- Component tests for the pickers, save, reset and the unsaved-changes prompt.

**Manual:**
- Headless walk: build an Insignia, save, reload, open the account menu; screenshots.

## Out of scope

- The Succession Mark picker (AR-0389).

## Notes

Built with: The Account page has an Insignia panel (`InsigniaBuilder.tsx`): a 160 px live preview with a spoken summary ("Octagon frame, Quartered field, Gear symbol"), then tabs for Frame, Field, Symbol and Colors. Each picker is a radio group drawn as small Insignia (arrow keys move through it); colors are four swatch groups over the Cold Steel palette. Earned parts the player doesn't own show disabled with "Locked: how"; store parts are hidden and retired parts show only while in use. Save sends `PUT /api/me/insignia`, Undo goes back to the saved one, and Use initials sends `DELETE`. API problems show on the panel. A saved Succession Mark is kept untouched (its picker is AR-0389). The app's router is declarative and can't block navigation, so `useLeaveGuard` (`app/leave-guard.tsx`) catches same-site link clicks while there are unsaved changes and asks first, and asks the browser before a reload or closed tab; the browser's back button isn't caught.
