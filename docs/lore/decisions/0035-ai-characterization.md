# 0035 — AI characterization: the seed decides, AI writes

Status: Accepted, completed by [0083](0083-ai-model-and-spending.md) (model, calls and spending caps), amended by [0093](0093-template-text-storage.md) (only AI text is stored)
Date: 2026-12-11
Area: Design, Technical

## Context
Seeded generation gives the galaxy its structure: species traits, Enclave types, opinions, histories, events. It's weak at prose. Template-written descriptions start to feel repetitive after a few dozen reads. The developer asked whether an AI API could write characterization (names, histories, traits) cheaply enough, and whether it's worth it.

## Decision

### AI-1: the seed decides, AI writes
- **The seed decides everything the rules use:** traits, numbers, opinions, dispositions, history events, relationships. AI never decides a mechanic or a number.
- **AI writes the words** from those seeded facts: names, history prose, personality, descriptions.
- **AI is optional.** Every piece of AI-written text has a **template fallback**. The game is complete and playable with templates alone (if the AI service is down, slow, or over its spending cap).
- **Written once, stored, shared.** AI text can't be regenerated like seeded content, so it's saved as a stored change. Every Commander in that galaxy sees the same text, so each piece is paid for once per galaxy.
- **Written lazily.** Text is written the first time something needs it (first contact, a survey, a successor being offered), never in advance.

### AI-2: what AI writes
1. **Enclave profiles:** name, history, personality, culture, and leaders, from the Enclave's seeded traits and history.
2. **Species descriptions:** from seeded traits, when Science surveys the species.
3. **Successor bios:** for successor candidates, from their seeded predilections and drawbacks.
4. **Event text:** write-ups of events (seeded history events, NPC reactions, discoveries).

Not included: live AI conversation with NPCs (paid per message, hard to cap). Revisit later if wanted.

### AI-3: model choice is deferred
Decided by [0083](0083-ai-model-and-spending.md): Claude Opus 5.5 to start, switchable per text type, capped at $15 per galaxy and $120 overall per month. Originally deferred as Q65. Rough cost at current list prices ranges from under 1¢ to about 15¢ per player per month, depending on the model.

### AI-4: designed in from the start
The AI layer is part of the design from day one, not bolted on later. Every generated thing that has prose has:
- seeded **facts** (owned by `packages/sim`, deterministic);
- a **text** slot that holds either template text or AI text, with its source recorded (`template` or `ai`), the model used, and a prompt version.

Template text ships first; AI text can be switched on per galaxy without changing data formats.

## Rules
- **The AI call lives in `apps/api`, never in `packages/sim`.** The sim stays pure and deterministic; tests never depend on AI.
- **Facts in, prose out.** The prompt is built only from seeded facts and stored state. AI output is checked against a Zod schema; anything that fails is discarded and the template is used.
- **AI text never feeds back into the rules.** Nothing reads AI prose to make a decision.
- **Player text is sanitized** before it's put in a prompt (e.g. a Commander's chosen name).
- **Spending caps:** a monthly cap per galaxy and overall. Over the cap, templates are used.
- **Prompt and model are versioned** with the stored text (CLAUDE.md architecture rule 9).

## Proposed (to confirm when coding starts)
- **How AI fits the stateless request path.** A request that first needs a piece of text stores the template immediately and marks it *pending AI*. A later request that touches it (by any Commander) writes the AI version, within a short time limit, and replaces the template. No background jobs; the upgrade happens lazily, like timers. The swap from template to AI text should happen before most players read it closely, or only for text the player hasn't opened yet.

## Consequences
- **An intentional exception to "store changes, not generated content"** (architecture rule 6): AI text is generated content that is stored, because it can't be regenerated. Seeded facts are still never stored.
- Two Commanders in the same galaxy always read the same description of the same Enclave.
- Running costs stay small and capped; the game never depends on an outside service to work.
- Template writing is still real work: the game must read well without AI.
