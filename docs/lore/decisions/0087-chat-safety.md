# 0087 — Chat safety

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Resolves: Q86 (the rest of it: chat and its safety tools; age was settled by [0053](0053-in-house-auth-and-age-limit.md))
Completes: [0012](0012-commander-communication.md) (minimum moderation, retention, the proposed detection rule)
Related: [0005](0005-shared-galaxy-pve.md), [0009](0009-galaxy-lifecycle-and-encounters.md), [0031](0031-hosting.md), [0035](0035-ai-characterization.md), [0051](0051-dev-workflow-and-testing.md), [0052](0052-authentication-and-accounts.md), [0066](0066-milestones.md), [0077](0077-trade.md), [0083](0083-ai-model-and-spending.md), [0086](0086-distress-beacons.md)

## Context
[0012](0012-commander-communication.md) gave Commanders live free-text chat limited by comms range, delivered by polling, never changing game state. It required block or mute, report, rate limits and a retention policy before launch, and proposed that a message from an uncontacted Commander counts as detection. [0053](0053-in-house-auth-and-age-limit.md) made players 18+ and left Q86 open: does live chat stay, and with what safety tools? The game is run by one developer, and galaxies hold at most 25 Commanders, so chat volume is small. The tools should be simple, cheap and mostly automatic, with a human making the final calls.

## Decision

### Live chat stays (86a)
- Free-text chat stays as in [0012](0012-commander-communication.md), within comms range ([0066](0066-milestones.md) widens it with milestones).
- Each player picks a **Comms Setting**:
  - **Open:** anyone in comms range can Hail you.
  - **Contacts only** (the default): only Commanders you've already contacted can message you.
  - **Off:** no chat.
- The setting never affects game state. Treaties, trade offers and diplomacy are structured and work whatever it says.

### Hails (86b)
- The first message to a Commander you haven't contacted is a **Hail**: a single short message. You can't send that Commander another until they reply or 24 hours pass.
- **Receiving a Hail counts as Detection of the sender**, as hearing a beacon does ([0086](0086-distress-beacons.md)). This accepts the rule [0012](0012-commander-communication.md) proposed.
- Ignoring or declining a Hail is free and silent.
- **There's no limit on how many Commanders you can Hail** (the user's change). Anyone in range can be hailed, subject to the general message rate limit and to the recipient's Comms Setting.

### Player controls (86c)
- **Block:** per account, across every galaxy. The blocked Commander's messages and Hails disappear, and they aren't told.
- **Mute:** a temporary block on one conversation (1 hour, 1 day or 1 week).
- **Delete:** removes your own copy of a conversation.
- **Leave:** exits a group channel.
- None of these change game state. Treaties, war and trade go on as before.

### Word filter and links (86d)
- **A server-side blocklist** for slurs and hate terms: the message is refused and the sender sees why.
- **An optional profanity filter for each reader**, off by default (players are adults).
- **No clickable links.** URLs show as plain text.

### Reports and moderation (86e)
- **A report** freezes a snapshot of the reported message plus about 20 messages around it. The evidence survives if the sender deletes their copy.
- **Report reasons** include harassment, hate, threats, doxxing, sexual content, real-money trading, impersonating staff, and **Hail Spam** (see below).
- Reports go to a **Moderation Queue** in a production admin area, open only to accounts with an admin role. It's separate from the dev tools, which production refuses ([0051](0051-dev-workflow-and-testing.md)). The developer reviews as the human moderator.
- **Automatic safeguard:** if several different players report the same Commander within a short window, that Commander's chat is muted until reviewed. This never touches their game.
- **Sanction ladder:** warning → 24-hour chat mute → 7-day chat mute → permanent **Chat Ban** → account ban for the worst cases (threats, doxxing, sexual content involving minors, illegal content). A Chat Ban fixes the Comms Setting at Off. The player still plays fully, using structured treaties and trade offers.
- **Appeals:** one per sanction, by email.
- No AI triage of reports at launch. Revisit if volume grows; any AI help would only order the queue, never decide ([0083](0083-ai-model-and-spending.md)).

### Hail Spam (86f, the user's change)
- Hailing has no count limit, so repeatedly hailing players who ignore you, or mass-hailing everyone in range, is handled by reports instead.
- **Hail Spam** is its own report reason with its own lighter ladder, separate from the conduct ladder above: notice → 24-hour **Hail Cooldown** (no new Hails; existing conversations unaffected) → 7-day Hail Cooldown → Hails off until the developer lifts it.
- Hail Spam alone never leads to a chat mute, a Chat Ban or an account ban. Content in a Hail (slurs, threats) is judged on the conduct ladder like any message.
- The automatic safeguard applies: several different players reporting Hail Spam within a short window pauses the sender's Hails until reviewed.

### Rate limits (86f)
- A maximum message length (about 500 characters) and a send rate (about 10 per minute, with a daily cap). Hails count toward the send rate.

### Retention (86g)
- Ordinary messages are kept about **90 days**, then deleted.
- Report snapshots are kept until the case is closed, plus about 1 year.
- A deleted account's messages show as "[deleted]".
- A galaxy's chat is deleted soon after the galaxy ends.

### Other public player text (86h)
- Commander names, dominion and currency names ([0077](0077-trade.md)), and ship, colony and Process names get the same blocklist and report button.
- A moderator can force a rename, resetting it to a seeded default. This costs no favor or game state.
- Player text is sanitized before any AI prompt (architecture rule 12).

### Who can talk at once (86i)
- One-to-one conversations, plus an **Alliance Channel** for each Alliance. A message reaches members within the speaker's comms range.
- No galaxy-wide or sector-wide public channel, keeping contact rare ([0009](0009-galaxy-lifecycle-and-encounters.md)).

### Rules and legal (86j)
- A short **Code of Conduct** is published with the Terms of Service and the privacy policy. It covers harassment, hate, threats, doxxing, real-money trading, impersonating staff, sexual content and Hail Spam.
- Anyone can report illegal content.
- Not legal advice: confirm with a lawyer before launch, as in [0053](0053-in-house-auth-and-age-limit.md).

## Alternatives considered
- **Structured messages only:** safest, but loses the social side [0012](0012-commander-communication.md) wanted.
- **A daily Hail cap:** stops spam automatically, but limits honest outreach. Replaced by Hail Spam reports (the user's choice).
- **AI triage or automatic-only sanctions:** more moving parts or no human judgment; not needed at this volume.
- **Public channels:** undercut the rarity of contact.

## Consequences
- Chat is safe by default (Contacts only) without limiting players who want to reach out.
- Moderation needs an admin role, an admin area with the Moderation Queue, and email for appeals.
- Storage stays small: chat retention is the main lever named in [0031](0031-hosting.md).
- New numbers question **Q113**: message length, send rate and daily cap, the auto-mute and auto-pause report thresholds and window, mute and Hail Cooldown lengths, retention periods.
