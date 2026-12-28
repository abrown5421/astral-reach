# Writing templates

Every text in the game has a template: event lines, descriptions, profiles, bios. AI text is optional ([0035](../lore/decisions/0035-ai-characterization.md)): it may be off, over its cap or still waiting, so the game has to read well on templates alone. This guide keeps every feature's templates in one voice. AI prompts (E33) reuse its tone rules, so template and AI text read alike.

The engine and its syntax are in [`packages/sim/src/text/template.ts`](../../packages/sim/src/text/template.ts) (AR-0064). This guide covers how to write templates with it.

## Tone

- **Calm, serious, exact.** The game's look is a calm ship's console ([0092](../lore/decisions/0092-web-client-conventions.md)), and its text is the console's voice. It reports; it doesn't cheer, joke or dramatize. "The outbreak on Keth IV is Severe." is right; "Disaster strikes Keth IV!" isn't.
- **Plain words, short sentences.** Lead with what happened, then what it means. One idea per sentence.
- **No second-guessing the player.** State the facts and let the Commander judge. Don't tell them what to feel or what they should have done.
- **Neutral about choices.** No path is the right one (shared-galaxy rule 10), so the text doesn't praise one stance or scold another. Consequences are stated, not moralized.
- **No exclamation marks or emoji.**
- **"You" is the reading Commander,** and only in text that is about them (a slot whose subject is that Commander).

## Glossary terms

Use [glossary](../lore/glossary.md) terms exactly, with their capitals: Commander, Holding, Outbreak, Medpac, Atrocity, the Severity levels (Mild, Serious, Severe, Critical). Don't swap in synonyms for variety ("captain" for Commander, "plague" for Outbreak). Vary the sentence, not the term. A concept with no glossary entry gets one before it appears in text.

## Facts only

The seed decides; text describes ([0035](../lore/decisions/0035-ai-characterization.md), [0083](../lore/decisions/0083-ai-model-and-spending.md) 65e).

- **Every claim comes from a fact.** If the text says it, a fact holds it. No numbers, causes, outcomes or rules that the facts don't give.
- **No predictions.** "It will spread to the colony by morning" is a rule the text doesn't know. Say only what the facts say: "It is still rising."
- **Numbers come through filters** (`number`, `count`), so they're formatted the same everywhere.
- **Texts are shared.** One slot's text is read by every Commander who opens it, in the whole galaxy. Write it only from facts every one of them may know. Anything about one reader (their stock, their standing) belongs in a slot whose subject is that Commander.
- **Nothing reads text.** A template is never a place to put information the rules need.

## Length

- Each text type has a hard `maxLength` ([0083](../lore/decisions/0083-ai-model-and-spending.md) 65e), for template and AI text alike. **No text type's limit goes above 2,000 characters.** Starting points:

  | Tier | Delivery | Shape | Starting limit |
  |------|----------|-------|----------------|
  | event | short | one or two sentences | 200 |
  | description | long | one to three short paragraphs | 1,200 |
  | showcase | long | several paragraphs | 2,000 (the most any type may have) |

- Write well under the limit. A test renders every type's examples, including the longest valid facts, with 300 seeds in every template version. It fails if any output would go over the limit, even though the engine could cut it. The cut is a last resort, never part of the design.
- Give every free-text fact a `max` in its schema. The examples must include the longest valid values.

## Variants

Players read the same kinds of text many times. `{#pick}…{#or}…{/pick}` varies the wording per subject: each subject's seed always picks the same variant, so a text never changes on reread, and different subjects read differently.

**Every text type has at least 3 variants of its opening sentence,** whatever its tier. Longer texts also vary the later sentences every subject shares, so two profiles don't read alike past their first line.

- Variants say the same thing in different words. They never add or drop a fact.
- Keep each variant correct for every combination of facts. Read them all with every `{#if}` branch.
- Each `{#pick}` draws by its position, so a section that shows or hides doesn't reshuffle the others.

## Dark events

Atrocities, purges and eradication are part of the game, and the text treats them seriously, without gratuitous detail ([0083](../lore/decisions/0083-ai-model-and-spending.md) 65e).

- Say what happened, who did it and what it cost, in the same calm voice.
- No description of suffering, bodies or methods beyond what the facts name. No relish, no euphemism that hides what it was.
- No variants that are lighter or darker than each other: every variant carries the same weight.
- Use the glossary names (Atrocity, Purge, Eradication Contract). They are serious terms; don't decorate them.

## Player-written names

Names and notes players write reach templates only as facts the text type lists in `playerText`, with their kind (`display-name`, `dev-note`). The engine sanitizes them first (AR-0065): markup, control and invisible characters are removed, and length is capped by the kind.

- Use a name as a plain name: `{commanderName}`, `{commanderName|possessive}`. Don't quote names. Do quote things players wrote, such as notes, with `quoted`.
- Never put player text in a template source, and never build a template from it.
- A name can be anything that passes moderation, so don't build grammar on it: no pronouns for Commanders (use the name or "the Commander"), and no assumptions about plural or gender.
- A new kind of player text (a holding name, a fleet name) gets a kind and a limit in [`moderation/player-text.ts`](../../packages/sim/src/moderation/player-text.ts) first.

## Worked example

An event line for an outbreak report. The facts:

```ts
export const outbreakReport = defineTextType({
  id: 'outbreak-report',
  tier: 'event',
  delivery: 'short',
  maxLength: 200,
  facts: z.strictObject({
    worldName: z.string().min(1).max(40),
    severity: z.enum(['Mild', 'Serious', 'Severe', 'Critical']),
    rising: z.boolean(),
    medpacs: z.number().int().min(0),
  }),
  examples: [
    { worldName: 'Keth IV', severity: 'Serious', rising: true, medpacs: 3 },
    { worldName: 'Keth IV', severity: 'Mild', rising: false, medpacs: 1 },
    { worldName: 'O'.repeat(40), severity: 'Critical', rising: true, medpacs: 9_999_999 },
  ],
});
```

The template, with three variants of the line and one fixed second sentence:

```ts
'outbreak-report': [
  '{#pick}Outbreak on {worldName}: {severity}{#if rising}, and rising{/if}.',
  '{#or}Medical reports {severity|a} outbreak on {worldName}{#if rising}. It is still spreading{/if}.',
  '{#or}{worldName} has {severity|a} outbreak{#if rising}, still rising{/if}.{/pick}',
  ' {#if medpacs}{medpacs|count:Medpac:Medpacs} in stock.{#else}No Medpacs in stock.{/if}',
].join(''),
```

What it renders for different subjects (from the real engine):

| Facts | Output |
|-------|--------|
| Keth IV: Serious, rising, 3 Medpacs | Keth IV has a Serious outbreak, still rising. 3 Medpacs in stock. |
| | Outbreak on Keth IV: Serious, and rising. 3 Medpacs in stock. |
| | Medical reports a Serious outbreak on Keth IV. It is still spreading. 3 Medpacs in stock. |
| Keth IV: Mild, not rising, 1 Medpac | Outbreak on Keth IV: Mild. 1 Medpac in stock. |
| Oru: Severe, rising, no Medpacs | Medical reports a Severe outbreak on Oru. It is still spreading. No Medpacs in stock. |

What it does right:

- Every claim is a fact: the world, the Severity, whether it's rising, the stock. It doesn't say how bad it will get or what to do.
- The glossary terms keep their capitals ("a Serious outbreak", "Medpacs", Medical as the department), and `a` picks the article by sound.
- `count` handles 1 and many; `{#else}` covers zero.
- Every variant reads correctly with `rising` on and off.

A player-written name, for comparison: `'{commanderName|possessive} fleet holds position.'` with `playerText: { commanderName: 'display-name' }` renders `Iris Kess's fleet holds position.` A name sent as `  <b>Vale</b>` plus a zero-width space renders `Vale's fleet holds position.`

## Shipping a text type

1. **Define the text type** next to its feature in `packages/sim`, with its facts schema (limits on every string), `playerText` and `examples` (including the longest valid facts). Register it in [`text/registry.ts`](../../packages/sim/src/text/registry.ts), or with the dev types if it's dev-only.
2. **Deliver it.** For short text, add an inline source to the game rules (`inlineTexts`, AR-0066), and views will carry it in `view.texts`. For long text, add a facts source in [`apps/api/src/text/long-texts.ts`](../../apps/api/src/text/long-texts.ts), and players open it from `GET /api/galaxies/:galaxyId/texts/:slot`.
3. **Write the template in a new template version.** A version is frozen once any galaxy uses it, and version 1 is in use. Add `templates/vN.ts` holding only the new and changed templates, register it in `templates/index.ts`, and raise `CURRENT_TEMPLATE_VERSION`. Each galaxy renders a type with the newest version, no newer than its own, that has the type. A type newer than the galaxy's version renders with the version that introduced it ([0116](../lore/decisions/0116-new-text-types-in-pinned-galaxies.md)). So a new type reaches every galaxy, and nothing anyone has read changes.
4. **Freeze it.** Add `fixtures/templates-vN.ts` (copy the previous fixture's shape) with:
   - the version;
   - a fingerprint for each of its templates;
   - sample output for every example of every type it has, three subjects each.

   List it in the template tests' `FIXTURES`. The fixture assertions show each fingerprint and each sample's actual text; read each one before you paste it in. From then on, changing a template in the version, or adding or removing one, fails the test.
5. **Read every variant** with every example, then run the sim tests: coverage (every registered type renders in every version), the length test and the fixtures.
