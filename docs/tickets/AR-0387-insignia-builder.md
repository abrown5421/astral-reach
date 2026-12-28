# AR-0387 — Insignia builder

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | M |
| Depends on | AR-0385, AR-0386 |
| Canon | [0120](../lore/decisions/0120-account-menu-and-insignia.md) |
| Branch | `feat-ar-0387-insignia-builder` |
| PR | — |

## Context

Players build their Insignia on the Account page (0120).

## Requirements

1. An **Insignia** section on the Account page: a large live preview and one picker per layer (frame, field, symbol, colors), each showing the parts as small drawings.
2. Earned parts the player doesn't own show locked, with how they're earned; store parts don't show until any exist.
3. Save sends `PUT /api/me/insignia`; "Use initials" returns to the initials form; leaving with unsaved changes asks first.
4. The pickers work from the keyboard and announce the selected part.

## Acceptance criteria

- [ ] A player builds, saves and reloads an Insignia, sees it in the account menu, and can return to initials.

## Test plan

**Automated:**
- Component tests for the pickers, save, reset and the unsaved-changes prompt.

**Manual:**
- Headless walk: build an Insignia, save, reload, open the account menu; screenshots.

## Out of scope

- The Succession Mark picker (AR-0389).

## Notes


