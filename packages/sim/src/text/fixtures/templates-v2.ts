// Template version 2's fixture (AR-0075): the fingerprint of each of its templates (one per text
// type, 0116) and sample output for every example of every text type it has, three subjects each.
// NEVER edit this to make a test pass: a mismatch means version 2 changed. Put the change in a new
// template version instead.

export const TEMPLATES_V2_FIXTURE = {
  version: 2,
  fingerprints: { 'galaxy-name': '3f03ace5' },
  samples: [
    { type: 'galaxy-name', example: 0, subject: 'subject-a', text: 'Arathis Wheel' },
    { type: 'galaxy-name', example: 0, subject: 'subject-b', text: 'Velathis Expanse' },
    { type: 'galaxy-name', example: 0, subject: 'subject-c', text: 'Keranth Deep' },
  ],
} as const;
