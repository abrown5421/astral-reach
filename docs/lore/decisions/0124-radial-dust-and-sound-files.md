# 0124 — Radial space dust, and committing the sound files

Status: Accepted
Date: 2026-12-29
Area: Design, Technical
Amends: [0123](0123-living-sign-in-backdrop.md) (the space dust's path), [0122](0122-sound-effects.md) (when sound files are committed; how long a cue plays)

## Context
After the living sign-in backdrop shipped ([AR-0399](../../tickets/done/AR-0399-living-sign-in-backdrop.md)), the developer noted that the dust all drifts one way, along a single axis, and asked for it to move in many directions. The developer also added 11 of the 13 missing sound files. They said they have permission to use every file in the sound bank, including `notify-first-contact.mp3`, and asked for the files to be used now, with the licenses to follow. Several files also turned out to be long: up to 31 seconds.

## Decision
- **Space dust moves radially (amends 0123).** Each mote travels outward from a point behind the emblem, on its own seeded direction, fading in as it leaves the center and leaving the field at the edge. That gives a slow sense of drifting forward through space. The speeds stay calm: each mote takes 40 to 90 seconds.
- **The sound files are committed now (amends 0122).** On the developer's statement that they have permission to use every file, all files in the sound bank go into the repository.
  - The credits file records each file's source, author and license as the developer supplies them; until then, each row says it's used with the developer's permission.
  - 0122's rule against sounds from existing games, films or shows is waived for `notify-first-contact.mp3`, at the developer's call.
  - The developer accepts the risk of redistributing these files in a public repository.
- **Cues have a length cap (amends 0122).** Each cue plays for at most its cap and fades out over its last quarter-second:
  - Interface: 0.8 s;
  - Notifications: 2.5 s;
  - Events: 4 s;
  - milestones, founding and succession: 6 s.
  - The player also skips silence at the start of a file, so every cue fires the instant its action happens.
- **Very long files are cut** at an MP3 frame boundary, a little past their cap. That applies to `vessel-damage.mp3`; the fade hides the cut.

## Alternatives considered
- **Dust along several fixed bands:** still reads as lines, not depth.
- **Waiting for every license before committing:** the developer chose to commit now.
- **Playing whole files:** a 31-second hull-damage sound would play over everything that follows.

## Consequences
- AR-0400 makes the dust radial. AR-0395 commits the files without waiting for licenses, and AR-0394's player gains the length cap, the fade and the silence skip.
- The credits file must be completed when the developer supplies sources and licenses.
