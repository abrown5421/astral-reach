# 0093 — Template text isn't stored; only AI text is

Status: Accepted, amended by [0116](0116-new-text-types-in-pinned-galaxies.md) (text types added after a galaxy's version)
Date: 2026-12-21
Area: Technical
Amends: [0035](0035-ai-characterization.md) ("written once, stored, shared" now applies to AI text only)
Related: [0004](0004-seeded-generation.md), [0051](0051-dev-workflow-and-testing.md), [0083](0083-ai-model-and-spending.md)

## Context
[0035](0035-ai-characterization.md) said characterization is written once, stored and shared, and [0083](0083-ai-model-and-spending.md) said the first request "stores the template" while the AI version is written. But template text can always be rebuilt from seeded facts, and architecture rule 6 says generated content isn't stored. Planning E06 also needed a rule for where stored text lives and what counts as "read" (0083 only rewrites unread text).

## Decision
- **Template text is generated on demand, never stored.** It's deterministic: the same facts, seed and template version always give the same words.
- **Each galaxy pins its template version,** like its generator version ([0051](0051-dev-workflow-and-testing.md)), so a template update never changes text players have already seen. New template versions apply to new galaxies unless a deliberate migration says otherwise.
- **Only AI text is stored,** the exception 0035 already names, because it can't be regenerated. A text slot is stored when AI work starts (status "waiting for AI") and holds the AI text once written, with its source, model and prompt version.
- **Stored text lives in its own `texts` collection,** keyed by galaxy and slot, shared by every Commander in the galaxy and kept out of the galaxy document.
- **What counts as read:** text is read when it's delivered for display. Short text (event lines) arrives inline with the view, so it counts as read when a view first includes it. Long prose (profiles, bios, histories) is fetched only when a player opens it; the first fetch records the read.

## Alternatives considered
- **Store every template text on first use:** simple, but stores thousands of regenerable texts per galaxy, against rule 6.
- **Text inside the galaxy document:** pushes it toward MongoDB's document size limit.
- **Counting text as read whenever it's computed:** would mark nearly everything read, leaving AI nothing to replace.

## Consequences
- Template versions join the generator version as pinned values on each galaxy.
- The "first request stores the template" step in 0083's call flow becomes "first request records a slot waiting for AI and shows the template".
