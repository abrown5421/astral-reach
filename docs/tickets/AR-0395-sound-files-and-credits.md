# AR-0395 — Sound files and credits

| Field | Value |
|-------|-------|
| Type | chore |
| Epic | E39 Sound effects |
| Status | Blocked |
| Size | S |
| Depends on | [AR-0394](AR-0394-sound-cue-catalog-and-player.md) |
| Canon | [0122](../lore/decisions/0122-sound-effects.md), [0117](../lore/decisions/0117-api-serves-the-web-app.md) |
| Branch | `chore-ar-0395-sound-files-and-credits` |
| PR | |

## Context

The developer collected 37 of the 50 sound files in a local sound bank. The repository is public, so each file may be committed only with a license that allows redistribution in it (0122).

**Blocked:** waiting on the developer for each file's source, author and license. `notify-first-contact.mp3` also needs a replacement: its tags name a franchise's sound effect, which 0122 rules out.

## Requirements

1. Copy the sound bank's files into `apps/web/public/sounds/`, keeping their names, once every file's license is known and qualifies (0122). A file whose license doesn't qualify stays out, and its cue keeps its fallback.
2. Add `apps/web/public/sounds/CREDITS.md`: one row per file with its cue, source (a link), author and license, plus the attribution text any CC BY file requires.
3. Mark each committed cue as having a file in the catalog (AR-0394).
4. A test checks that the catalog and the folder agree: every cue marked as having a file has one, every file in the folder is a catalog cue, and every file has a credits row.
5. Keep the folder small: each file under 300 KB and the whole folder under 4 MB. Trim long tails or silence at the start where a file breaks this or starts late.
6. Check that the API serves the files with an audio MIME type and the web app's content security policy allows them (0117).

## Acceptance criteria

- [ ] Every committed file has a qualifying license recorded in `CREDITS.md`.
- [ ] No committed file comes from an existing game, film or show.
- [ ] The catalog-and-folder test passes, and the size limits hold.
- [ ] In a production-style build served by the API, every committed cue plays.

## Test plan

**Automated:**
- The catalog, folder and credits test.

**Manual:**
- Browser: build the web app, start the API, and play every cue from the gallery's Sound section; check the network panel for `audio/mpeg` responses and no CSP errors.

## Out of scope

- The 13 cues with no file yet (they keep their fallbacks until files arrive).
- Loudness matching beyond each cue's base volume.

## Notes

Adding a missing cue later is the same steps for one file: the file, its credits row, and its catalog flag.
