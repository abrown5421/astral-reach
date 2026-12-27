// Template version 1 (AR-0064). FROZEN once any galaxy uses it: a change here fails the fixture test
// (fixtures/templates-v1.ts). Put changed or new templates in a new version (v2.ts) instead, and
// register it in templates/index.ts. How to write templates: docs/procedures/writing-templates.md.

export const TEMPLATES_V1: Readonly<Record<string, string>> = {
  // The dev-only sample (dev/dev-text.ts): long text about a Commander's dev notes.
  'dev-sample': [
    '{#pick}A dev sample about {commanderName}.{#or}{commanderName|possessive} dev sample.{#or}Dev sample: {commanderName}.{/pick}',
    '',
    "{#if noteCount}{#pick}{commanderName} has written {noteCount|count:note:notes}{#or}{commanderName|possessive} log holds {noteCount|count:dev note:dev notes}{/pick}{#if recentNotes}, most recently {recentNotes|quoted|list}{/if}.{#else}{commanderName} hasn't written any notes yet.{/if}",
    '{#pick}The galaxy has {commanderCount|count:Commander:Commanders} in it.{#or}{commanderCount|count:Commander:Commanders} {commanderCount|noun:shares:share} this galaxy.{/pick}',
    '',
    'This is sample text for the template engine; real text types arrive with their features.',
  ].join('\n'),
};
