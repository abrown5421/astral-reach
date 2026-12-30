// Template version 4 (AR-0106): only the templates new in this version. FROZEN once any galaxy uses
// it: a change here fails the fixture test (fixtures/templates-v4.ts). Put changed or new templates
// in a new version instead. How to write templates: docs/procedures/writing-templates.md.

/** One `{#pick}` of the options. */
const pick = (options: readonly string[]) => `{#pick}${options.join('{#or}')}{/pick}`;

/** A sentence about one trait, shown only for that trait. */
const traitLine = (trait: string, options: readonly string[]) =>
  `{#if trait.${trait}}${pick(options)}{/if}`;

export const TEMPLATES_V4: Readonly<Record<string, string>> = {
  // A Department Head's or crew candidate's bio (departments/head-text.ts): where they came from,
  // their age when first named, then their trait and what it means for the department.
  'head-bio': [
    pick([
      "{#if founding}One of the expedition's founding officers{#else}Put forward from the vessel's crew{/if}, they were {age} when first named for {departmentName}.",
      'At {age}, {#if founding}they were among the officers chosen for {departmentName} before launch{#else}they rose through the crew to stand for head of {departmentName}{/if}.',
      '{departmentName} first named them at {age}, {#if founding}as one of the officers who set out with the expedition{#else}from among the crew who had served under the last head{/if}.',
    ]),
    ' ',
    traitLine('driven', [
      'They push hard and rarely stop to check the margins.',
      'They set a fast pace and accept the risks that come with it.',
    ]),
    traitLine('pragmatic', [
      'They solve problems with whatever is at hand, and finish fast.',
      'They would rather patch a fix now than wait for the right part.',
    ]),
    traitLine('meticulous', [
      'They check every figure twice before signing off.',
      'Nothing leaves their hands until it is right, however long that takes.',
    ]),
    traitLine('daring', [
      'They aim for the best result and take long chances to reach it.',
      'They try what others call reckless, and it often pays.',
    ]),
    traitLine('cautious', [
      'They plan for every failure before the work begins.',
      'They will not start until every risk is covered.',
    ]),
    traitLine('conventional', [
      'They follow the manual to the letter.',
      'They trust proven methods over clever ones.',
    ]),
    '\n\n',
    pick([
      'The crew call them {traitName|lower}: expect {benefit}, and {drawback}.',
      'In charge of {departmentName}, {traitName|lower|a} head brings {benefit}, at the cost of {drawback}.',
      'Their record as {traitName|lower|a} officer shows {benefit} and, just as surely, {drawback}.',
    ]),
  ].join(''),
};
