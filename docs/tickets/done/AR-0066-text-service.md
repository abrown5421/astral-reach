# AR-0066 — Text service

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E06 Text and templates |
| Status | Done |
| Size | M |
| Depends on | [AR-0063](AR-0063-text-types-and-text-slots.md), [AR-0064](AR-0064-template-engine.md), [AR-0017](AR-0017-galaxy-store.md) |
| Canon | [0035](../../lore/decisions/0035-ai-characterization.md), [0083](../../lore/decisions/0083-ai-model-and-spending.md), [0093](../../lore/decisions/0093-template-text-storage.md), [CLAUDE.md](../../../CLAUDE.md) architecture rules 4, 6, 12 |
| Branch | `feat-ar-0066-text-service` |
| PR | [#77](https://github.com/abrown5421/astral-reach/pull/77) |

## Context

One place in the API resolves any text: stored AI text when it exists, template text otherwise, and records when long text is first read (0093). The AI layer later plugs into its hook.

## Requirements

1. A `texts` collection (AR-0015 helpers) storing text records (AR-0063), indexed by galaxy and slot key.
2. `resolveText(galaxy, slotKey, facts)`: returns stored AI text if present; otherwise renders the template with the galaxy's pinned template version (AR-0064). Returns the text plus its source.
3. **Inline (short) text** in views: resolved in bulk for a view, and recorded as read the first time a view includes it (one write per text, batched per request).
4. **Long text**: `GET /api/galaxies/:id/texts/:slot` resolves it on open and records the first read if not yet recorded.
5. An **AI writer hook**: an interface the service calls when text is resolved and not yet AI-written (to start or collect AI work). The default implementation does nothing; E33 supplies the real one. AI is off in `local` and `test` unless a flag turns it on (0083 65f).
6. Failures in the hook never block a response: the template is returned.
7. No text state kept in memory between requests (rule 4).

## Acceptance criteria

- [x] Without AI, every text resolves to its template.
- [x] With a stored AI record, the AI text is returned.
- [x] First reads are recorded once for inline and long text.
- [x] A failing hook still returns the template.

## Test plan

**Automated:**
- API tests with fixture text records and a stub AI hook (including one that throws).

**Manual:**
- Postman: fetch a sample long text twice and check the first-read time stays the same.

## Out of scope

- Calling Anthropic, batching and caps (E33).

## Notes

Commander views (AR-0019) call this service for inline text; keep the bulk path efficient (one query for all of a view's slots).

Built with: `apps/api/src/text/text-service.ts`, the one resolver: one query for every slot in a request, then AI text if it's stored, otherwise the template with the galaxy's pinned version. First reads go into the new `texts` collection (`stores/texts.ts`) in at most two batched writes. `view.texts` carries the inline short text in views and command answers (the sim's `inlineTexts` rule; none are registered yet). `GET /api/galaxies/:galaxyId/texts/:slot` serves long text, with facts from `text/long-texts.ts`. The AI writer hook (`text/ai-writer.ts`) does nothing by default, is gated by the `AI_TEXT` setting (off in local and test), and if it throws, the template is shown. Typed collections now accept discriminated unions and `insertManyIfAbsent`.
