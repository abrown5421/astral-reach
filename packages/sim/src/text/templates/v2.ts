// Template version 2 (AR-0075): only the templates new in this version. FROZEN once any galaxy uses
// it: a change here fails the fixture test (fixtures/templates-v2.ts). Put changed or new templates
// in a new version instead. How to write templates: docs/procedures/writing-templates.md.

export const TEMPLATES_V2: Readonly<Record<string, string>> = {
  // A galaxy's name (space/galaxy-name.ts): a seeded first part, ending and form, like "Velmora
  // Expanse". The parts carry no meaning; every combination is checked against the name filter.
  'galaxy-name': [
    '{#pick}Vel{#or}Ar{#or}Tor{#or}Cael{#or}Oss{#or}Ner{#or}Hal{#or}Ith{#or}Mor{#or}Sar',
    '{#or}Ul{#or}Ven{#or}Ker{#or}Dra{#or}Lys{#or}Thal{#or}Or{#or}Esh{#or}Cyr{#or}Aun{/pick}',
    '{#pick}mora{#or}anth{#or}ivel{#or}orin{#or}enne{#or}athis{#or}uvar{#or}emir{#or}ion',
    '{#or}assa{#or}ethra{#or}olen{#or}ira{#or}aven{#or}une{#or}ostra{/pick}',
    ' {#pick}Expanse{#or}Drift{#or}Spiral{#or}Veil{#or}Deep{#or}Cloud{#or}Wheel{#or}Halo{/pick}',
  ].join(''),
};
