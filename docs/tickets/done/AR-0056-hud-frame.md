# AR-0056 — HUD frame

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0051](AR-0051-game-display-widgets.md), [AR-0053](AR-0053-routing-and-app-frame.md), [AR-0021](AR-0021-read-path.md) |
| Canon | [0001](../../lore/decisions/0001-browser-2d-client.md), [0045](../../lore/decisions/0045-ship-to-civilization.md) (one HUD frame), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0056-hud-frame` |
| PR | [#63](https://github.com/abrown5421/astral-reach/pull/63) |

## Context

One HUD frame for the whole game: panels and map levels are added as the civilization grows, nothing is swapped out (0045).

## Requirements

1. Load the Commander view (AR-0021) for the galaxy in the route.
2. Top bar: Commander name, galaxy, current game date and real time, current milestone (placeholder until E11).
3. Module navigation: a list of panels from the registry (AR-0057).
4. Main area showing the selected panel.
5. An event and report feed from the view's events, using AR-0051.
6. Keyboard shortcuts for switching panels, listed in a help dialog.
7. UI text uses glossary terms exactly ([glossary](../../lore/glossary.md)).
8. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.
9. The web app never runs the sim to change state; it only shows views and sends commands ([CLAUDE.md](../../../CLAUDE.md) architecture rule 3).

## Acceptance criteria

- [x] The HUD loads a Commander view and shows the top bar, navigation, panel area and feed.
- [x] Panels switch by mouse and keyboard.
- [x] The feed shows events.

## Test plan

**Automated:**
- Component tests with a fixture view.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Real panels (their epics).

## Notes

Start with one placeholder "Bridge" panel so the frame has something to show.

Built with: The HUD lives at `/galaxy/:galaxyId/:panelId?` with its own frame: a top bar (My galaxies, Commander, galaxy short ID, game date, real time, milestone, Shortcuts), a Panels nav (number keys 1–9, `?` for the shortcut list), the panel area and an Events feed. The Bridge is the only panel so far; AR-0057 adds the registry's stages and unlocks. The UI says "Panels" because the glossary uses "Module" for ship parts.
- Fixed an AR-0052 bug: the view endpoint returns `{ view }`, and the client expected a bare view. `commanderView` now returns `{ view, receivedAt }` so the clock can count on from the server's time.
- New `sendCommand` mutation: posts a command, updates the cached view, and adds the returned events to the feed.
- The feed is per visit (newest first, 100 at most, cleared on sign-out), because the view carries no events. A stored event history would need an API change.
- The Dialog gained a generic `Dialog` next to `ConfirmDialog`, sharing focus trapping.
- Dev builds show a dev notes panel on the Bridge that sends the `dev-note` command, so the feed can be walked.
