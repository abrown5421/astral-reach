# Galaxy Lifecycle

Status: Canon (numbers provisional)
Decisions: [0004](../decisions/0004-seeded-generation.md), [0007](../decisions/0007-galaxy-capacity.md), [0009](../decisions/0009-galaxy-lifecycle-and-encounters.md), [0010](../decisions/0010-permanent-galaxies-neglect-decay.md)

How galaxies are created, filled, and aged. Values marked *(provisional)* are starting points to be tuned.

## Creation
- The server creates a galaxy when a player begins an expedition and no galaxy is currently enrolling.
- A galaxy is generated from a **seed** (never shown to players) and has a generated **name**.
- On creation, the galaxy reserves **25 starting regions**, spread far apart.

## Enrollment
- A new galaxy is **enrolling**: it accepts new Commanders.
- Enrollment ends when the galaxy has **25 Commanders**, or when the **enrollment window** ends, whichever comes first. Window length: **2–4 weeks** *(provisional)*.
- After enrollment ends the galaxy is **closed**: no new Commanders, ever. Places freed by leaving players are not refilled.

## Joining
- **Begin Expedition:** the server places the player into the **oldest enrolling galaxy with room**, in a random unused starting region. Normally only one galaxy enrolls at a time; if none is enrolling, exactly one is created ([0096](../decisions/0096-lifecycle-details.md)).
- **Invite code:** a Commander in an enrolling galaxy can share a code that places a friend in the same galaxy, if it still has room. Codes last until the galaxy closes or are revoked; each Commander has a small cap.
- **While you were away:** on signing in, a Commander sees a summary of what resolved since their last visit.

## Starting distance
- Starting regions are far enough apart that the **arrival-system** and **nearby-systems** stages can't reach another Commander.
- Contact becomes possible at **sector** scale (traces at the edges) and more likely at **galaxy** scale.
- Tuning: galaxy size, distance between starting regions, and expansion speed. Target: first contact with another player typically happens **weeks** into a galaxy, not days *(provisional)*.

## Neglect decay
*(Replaces dormancy; see [0010](../decisions/0010-permanent-galaxies-neglect-decay.md).)*
- A civilization's reach has to be kept up through regular play.
- After a **grace period** of about **3 days** without activity *(provisional)*, holdings start being lost **from the outside in**: lowest [hold strength](../decisions/0011-home-world-and-hold-strength.md) first.
- Target pace: a week away costs some outer frontier; long absences shrink the civilization toward its home system *(provisional)*.
- The **home world is never lost.** A returning Commander resumes from whatever remains.
- Lost holdings become **derelicts** (abandoned outposts, silent stations, drifting vessels) that other Commanders can explore.
- Absent civilizations aren't frozen: their timers continue, departments follow standing orders, and normal war rules apply.
- **Activity** is any command the Commander sends; signing in or viewing doesn't count ([0096](../decisions/0096-lifecycle-details.md)).

## Galaxy end
Galaxies **never end** ([0010](../decisions/0010-permanent-galaxies-neglect-decay.md)). No seasons, no finale.
