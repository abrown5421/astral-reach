# AR-0398 — Notice and event sounds

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0394](done/AR-0394-sound-cue-catalog-and-player.md), [AR-0056](done/AR-0056-hud-frame.md), [AR-0058](done/AR-0058-keeping-the-view-fresh.md) |
| Canon | [0122](../lore/decisions/0122-sound-effects.md), [0002](../lore/decisions/0002-time-model.md) |
| Branch | `feat-ar-0398-notice-and-event-sounds` |
| PR | |

## Context

Game events reach the client in command answers and refreshed views, and the HUD's event feed describes each kind (AR-0056). 0122 has every event kind name its cue where it's described, so later epics pick a cue when they add a kind and can't forget.

## Requirements

1. **Toasts** play a cue by tone: info and success play `notify-general`, warning plays `notify-warning`, danger plays `notify-critical`. A toast may name its own cue, or none.
2. **Event kinds name their cue.** The description of each event kind (`apps/web/src/hud/event-text.ts`) must include a `cue`: a `CueId`, or `null` for silent. The type makes it required, so a new kind doesn't compile without one. Existing kinds:
   - `dev-timer-fired` plays `notify-timer-complete`;
   - `commander-ownerless` plays `notify-warning`;
   - the dev note and dev timer kinds are silent.
   - Unknown kinds (the fallback text) are silent.
3. **When events arrive** in one command answer or view refresh, the client plays them as one batch (`playBatch`): only the highest-priority cue. Events already in the feed never play again, and nothing plays on the page's first load of the view.
4. If the "While you were away" report (AR-0098) has landed, its events play as one batch when the report first shows; if not, AR-0098 does this when it's built.
5. Update the feed's comment so systems adding kinds know to choose a cue from 0122's table.

## Acceptance criteria

- [ ] Each toast tone plays its cue once; a toast with `cue: null` is silent.
- [ ] A dev timer firing plays `notify-timer-complete` when the client learns of it.
- [ ] Several events in one answer play one cue, the highest-priority one.
- [ ] Reloading the page doesn't replay sounds for events already seen.
- [ ] Adding an event kind without a `cue` fails typecheck.

## Test plan

**Automated:**
- Unit tests with the player mocked: toast tones, each existing event kind's cue, batches, no replay on first load, and a type test (`@ts-expect-error`) that a kind without a cue doesn't compile.

**Manual:**
- Browser: load a scenario, schedule two dev timers, skip time past both, and hear one `notify-timer-complete` as the feed shows both events.

## Out of scope

- Cues for game events that don't exist yet: each feature ticket chooses its kind's cue from 0122's table when it adds the kind.

## Notes

0122's table says which cue each future event should use; the `cue` field makes the choice impossible to skip.
