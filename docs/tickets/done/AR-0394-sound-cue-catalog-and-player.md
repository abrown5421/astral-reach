# AR-0394 — Sound cue catalog and player

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E39 Sound effects |
| Status | Done |
| Size | M |
| Depends on | none |
| Canon | [0122](../../lore/decisions/0122-sound-effects.md), [0124](../../lore/decisions/0124-radial-dust-and-sound-files.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0394-sound-cue-catalog-and-player` |
| PR | [#133](https://github.com/abrown5421/astral-reach/pull/133) |

## Context

Every later sound ticket plays a Sound Cue through one player. This ticket builds the catalog of all 50 cues and the player that turns a cue name into sound, with no files yet: until AR-0395 adds them, every cue resolves to silence.

## Requirements

1. A sound module in `apps/web/src/sound/` holds the **cue catalog** from 0122: all 50 cues with their category (Interface, Notifications, Events), base volume, priority, whether a file exists, and fallback cue. `CueId` is a union type of the 50 names, so a misspelled cue doesn't compile.
2. **Sound settings** are kept per browser in local storage: on or off, master volume, and a volume per category. They're validated with Zod on read (bad or missing data gives the defaults: on, master 60%, categories 100%) and carry a version number. A hook reads and changes them; AR-0396 builds the controls.
3. **The player** uses the Web Audio API. One shared audio context, created lazily and resumed on the first click or key press. Files are fetched from `/sounds/<cue>.mp3` and decoded on first use, then cached. A failed fetch or decode is logged once and treated as a missing file.
4. `playCue(cue)` (and a `useSound()` hook returning it) resolves the cue. If its file is missing, it plays the fallback, or nothing. The gain is base volume × category volume × master volume, and it's silent when sound is off.
5. **Limits from 0122:** the same cue at most once per 150 ms; at most four overlapping sounds, where a higher-priority cue stops the lowest-priority one playing; in a hidden tab, only Notifications play.
6. `playBatch(cues)` plays only the highest-priority cue of a group, for many events arriving at once.
7. **Length (0124):** each cue plays for at most its cap (Interface 0.8 s, Notifications 2.5 s, Events 4 s; milestone, founding and succession 6 s) and fades out over its last quarter-second. Silence at the start of a file is skipped.
8. Nothing in this module may change game state or be read by game code (0122).

## Acceptance criteria

- [x] All 50 cues from 0122 are in the catalog with the listed fallbacks.
- [x] With the context unlocked, `playCue` plays the resolved file at the right gain; before the first click or key press it plays nothing and doesn't throw.
- [x] Missing files use their fallback; a missing file with no fallback is silent.
- [x] The repeat, overlap, hidden-tab and batch rules behave as in 0122.
- [x] Cues stop at their length cap with a fade, and start without leading silence.
- [x] Settings survive a reload, and corrupt stored settings fall back to the defaults.

## Test plan

**Automated:**
- Unit tests with a fake `AudioContext` and `fetch`: cue resolution and fallbacks, gain, mute, the 150 ms repeat rule, the four-sound cap with priority eviction, the hidden-tab rule, batches, and settings parsing (valid, corrupt, older version).
- A test that the catalog matches 0122's table (names, categories, fallbacks), and that no fallback chain loops.

**Manual:**
- Browser: in the dev gallery, a temporary list of cues; with no files yet, pressing each plays nothing and logs nothing worse than one "missing file" note per cue.

## Out of scope

- The sound files (AR-0395), the settings screen (AR-0396), and wiring cues to the UI and events (AR-0397, AR-0398).

## Notes

Keep the module free of React except the hooks, so the player logic tests without rendering. The gallery list can stay as a "Sound" gallery section once AR-0395 adds files.

Built with: `apps/web/src/sound/` holds three parts:
- `catalog.ts`: the 50 cues with their category, volume, priority, file flag, fallback and 0124 length cap, plus `resolveCue`.
- `settings.ts`: Zod-checked settings in local storage under `astral-reach.sound` (version 1), the `useSoundSettings` hook, and `gainFor`.
- `player.ts`: `SoundPlayer`, on Web Audio with an injectable environment for tests. It implements the repeat (150 ms), four-voice priority, hidden-tab, batch, length-cap with a 0.25 s fade, and leading-silence rules.

`index.ts` holds the shared player, `playCue`, `playBatch`, `useSound`, and `installSoundUnlock`. `main.tsx` calls the unlock; the first click or key press then preloads the Interface and Notifications cues. The file flags follow the developer's sound bank (48 files; `travel-plot-course` and `travel-jump-cancel` have none). Until AR-0395 commits the files, every fetch fails once with a warning and the cue stays silent. The gallery has a Sound section with a button per cue, showing each fallback.
