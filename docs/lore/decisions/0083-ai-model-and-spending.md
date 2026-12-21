# 0083 — AI model, calls and spending caps

Status: Accepted
Date: 2026-12-18
Area: Technical + Business
Resolves: Q65
Completes: [0035](0035-ai-characterization.md) (AI-3: which model writes AI text, and the spending caps)
Related: [0006](0006-tech-stack.md), [0008](0008-monetization-principles.md), [0031](0031-hosting.md), [0051](0051-dev-workflow-and-testing.md), [0077](0077-trade.md), [0080](0080-the-line-of-defection.md), [0081](0081-commander-style.md), [0082](0082-collapse-and-retirement.md)

## Context
[0035](0035-ai-characterization.md) set the rule (the seed decides, AI writes), template fallbacks, lazy writing, and storage once per galaxy, but deferred the model and caps (Q65). Since then the list of AI-written text has grown: Enclave profiles, species descriptions, successor bios, event text, milestone and Defection Events, Epithets, Breakaway, Successor State and Heir State stories, Chronicle entries, and suggested dominion and currency names ([0077](0077-trade.md), [0080](0080-the-line-of-defection.md), [0081](0081-commander-style.md), [0082](0082-collapse-and-retirement.md)).

## Decision

### Provider (65a)
- **Anthropic's Claude**, through the official TypeScript SDK (`@anthropic-ai/sdk`), called only from `apps/api`. **The developer approved this runtime dependency.**
- API usage is billed to a separate, pay-as-you-go **Claude Console** organization, not to any personal Claude subscription. The production key lives only in the Render API service's environment, never in the repo.

### Model (65b)
- **Start with Claude Opus 5.5 (`claude-opus-5-5`) for every text type**: the best prose while the game builds its following, at a cost that's small and capped.
- **The model is configuration per text type, not code.** Every stored text already records its model and prompt version ([0035](0035-ai-characterization.md)).
- **A switch applies to text written after it.** Existing text stays.
- **Only unread text is ever rewritten.** Each text records when it was first read; an upgrade pass may rewrite text no one has opened, never text players have read.
- **Planned step-down if costs outgrow revenue:** event text to Claude Haiku 5.5 first, then descriptions, showcase text (profiles, Epithets, stories) last or never.

### How calls are made (65c)
- **Message Batches API**, which fits the lazy, stateless request path: the first request that needs a text stores the template and submits a batch; a later request, by any Commander, collects the result and swaps it in. No background jobs.
- Each text type's fixed system prompt is cached.
- Structured outputs, checked against the Zod schema.
- The server-side refusal fallback is enabled. Any failure, refusal or schema mismatch keeps the template.

### Spending caps (65d)
- **$15 per galaxy per month** and **$120 overall per month.**
- Near a cap, text falls back to templates in this order: event text first, then descriptions, showcase text last.
- The Console organization's spend limit is set as a hard backstop behind the game's own caps.
- Caps are configuration: changing them needs no decision record.

### Content rules (65e)
- Facts in, prose out.
- Dark events (Atrocities, purges, eradication) are described seriously, without gratuitous detail.
- Player text is sanitized and quoted as data, never as instructions.
- Each text type has a hard length limit.

### Development and tests (65f)
- AI is off by default in local and test builds; templates are used. A flag turns it on.
- Tests never call the API. Recorded sample outputs (fixtures) cover parsing and the template-to-AI swap.
- A **sample bake-off** ticket confirms the model on real seeded facts, and measures real cost per galaxy, before launch.

## Consequences
- Rough estimate: about 3,000 texts per galaxy per month, about $13 per galaxy per month on Opus with batching and caching (~$0.50 per player). At the $120 overall cap that's about 9 active galaxies before new text falls back to templates; the bake-off and first galaxy replace this estimate with real numbers.
- Running costs beyond AI (Render, MongoDB Atlas) are covered by the monetization model, now open as **Q109** ([0008](0008-monetization-principles.md)).
- `.env` and keys stay out of git ([0076](0076-version-control-and-ticketing.md)).
