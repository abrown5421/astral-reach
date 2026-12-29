# AR-0395 — Sound files and credits

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E39 Sound effects |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0394](done/AR-0394-sound-cue-catalog-and-player.md) |
| Canon | [0122](../lore/decisions/0122-sound-effects.md), [0124](../lore/decisions/0124-radial-dust-and-sound-files.md), [0117](../lore/decisions/0117-api-serves-the-web-app.md) |
| Branch | `chore-ar-0395-sound-files-and-credits` |
| PR | |

## Context

The developer's sound bank now holds 48 of the 50 sound files; `travel-plot-course` and `travel-jump-cancel` are still missing. The developer has permission to use every file and asked for them to be committed now, with sources and licenses recorded when they arrive (0124).

## Requirements

1. Copy the sound bank's 48 files into `apps/web/public/sounds/`, keeping their names (0124).
2. Add `apps/web/public/sounds/CREDITS.md`: one row per file with its cue, source, author and license. Until the developer supplies them, a row says "Used with the developer's permission; source to be recorded" (0124).
3. Mark each committed cue as having a file in the catalog (AR-0394).
4. A test checks that the catalog and the folder agree: every cue marked as having a file has one, every file in the folder is a catalog cue, and every file has a credits row.
5. **Size:** no file over 300 KB, and the folder under 6 MB.
   - `vessel-damage.mp3` (31 s, 959 KB) is cut at an MP3 frame boundary to about 4 s. The player's length cap and fade (AR-0394, 0124) hide the cut.
   - Other long files are left as they are: they load only when first played.
6. Check that the API serves the files with an audio MIME type and the web app's content security policy allows them (0117).

## Acceptance criteria

- [ ] All 48 files are committed, each with a credits row.
- [ ] The catalog-and-folder test passes, and the size limits hold.
- [ ] In a production-style build served by the API, every committed cue plays.

## Test plan

**Automated:**
- The catalog, folder and credits test.

**Manual:**
- Browser: build the web app, start the API, and play every cue from the gallery's Sound section; check the network panel for `audio/mpeg` responses and no CSP errors.

## Out of scope

- `travel-plot-course` and `travel-jump-cancel` (they keep their fallbacks until files arrive).
- Loudness matching beyond each cue's base volume.

## Notes

Adding a missing cue later is the same steps for one file: the file, its credits row, and its catalog flag. When the developer supplies sources and licenses, a follow-up fills in the credits rows.
