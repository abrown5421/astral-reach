# 0096 — Galaxy lifecycle details

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Completes: [0009](0009-galaxy-lifecycle-and-encounters.md) (galaxy assignment, invite codes), [0010](0010-permanent-galaxies-neglect-decay.md) (what counts as activity)
Accepts: the "while you were away" report proposed in [0036](0036-quick-resolutions-batch-1.md)
Related: [0007](0007-galaxy-capacity.md), [0011](0011-home-world-and-hold-strength.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0052](0052-authentication-and-accounts.md), [0053](0053-in-house-auth-and-age-limit.md)

## Context
Canon set hidden seeds, "Begin Expedition", invite codes, enrollment windows, the 25 cap, permanent galaxies and neglect decay, but left open what counts as activity, which galaxy a new player joins, how starting regions are chosen, how invite codes work, and whether to show a summary of what happened while a player was away.

## Decision
- **Y1. Activity is any command the Commander sends.** Signing in or viewing doesn't count. Commands are cheap (reordering a queue counts), so keeping a civilization alive is never a chore, but an abandoned one still decays.
- **Y2. Begin Expedition joins the oldest enrolling galaxy with room,** so galaxies fill.
- **Y3. One enrolling galaxy at a time, normally.** When none is enrolling and several players begin at once, exactly one galaxy is created.
- **Y4. A new Commander's starting region is random among the unused ones,** stored when chosen.
- **Y5. Decay works from the start; holdings plug in later.** The decay engine (activity, grace period, lazily computed decay steps) loses the weakest holding through a hook that holdings fill in. The home world is never lost. Ownerless Commanders (deleted accounts) decay the same way.
- **Y6. Invite codes:** any Commander in an enrolling galaxy can create codes, up to a small cap; a code works for anyone until the galaxy closes or its creator revokes it; joining by code checks room and the normal joining requirements.
- **Y7. The "while you were away" report is accepted:** on signing in, a Commander sees a summary of what resolved since their last visit, built from the events timers already produce. There are still no notifications ([0036](0036-quick-resolutions-batch-1.md)).
- **Y8.** Numbers are provisional and tracked as **Q117**: the enrollment window (2–4 weeks), the decay grace period (3 days), the decay pace, the invite code cap and the join rate limit.

## Alternatives considered
- **Signing in counts as activity:** gentler, but an empire could sit untouched forever.
- **Fixed region order:** predictable placement could be gamed by friends joining together.
- **Single-use invite codes:** more to manage for no real gain in a galaxy of 25.

## Consequences
- The server needs a race-safe way to create galaxies and to fill the last places.
- The "while you were away" report needs each Commander's last-visit time.
- New terms: Invite Code, Activity, While-You-Were-Away Report.
