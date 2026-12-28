// Template version 1's fixture (AR-0064): the fingerprint of each of its templates (one per text
// type, 0116) and sample output for every example of every text type it has, three subjects each.
// NEVER edit this to make a test pass: a mismatch means version 1 changed. Put the change in a new
// template version instead.

export const TEMPLATES_V1_FIXTURE = {
  version: 1,
  fingerprints: { 'dev-sample': '80e6f0e3' } as Readonly<Record<string, string>>,
  samples: [
    {
      type: 'dev-sample',
      example: 0,
      subject: 'subject-a',
      text: "Vale's dev sample.\n\nVale hasn't written any notes yet.\n1 Commander shares this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 0,
      subject: 'subject-b',
      text: "Dev sample: Vale.\n\nVale hasn't written any notes yet.\n1 Commander shares this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 0,
      subject: 'subject-c',
      text: "Vale's dev sample.\n\nVale hasn't written any notes yet.\nThe galaxy has 1 Commander in it.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 1,
      subject: 'subject-a',
      text: "Commander Ash's dev sample.\n\nCommander Ash has written 1 note, most recently “first light”.\n2 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 1,
      subject: 'subject-b',
      text: 'Dev sample: Commander Ash.\n\nCommander Ash has written 1 note, most recently “first light”.\n2 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.',
    },
    {
      type: 'dev-sample',
      example: 1,
      subject: 'subject-c',
      text: "Commander Ash's dev sample.\n\nCommander Ash has written 1 note, most recently “first light”.\nThe galaxy has 2 Commanders in it.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 2,
      subject: 'subject-a',
      text: "Iris Kess's dev sample.\n\nIris Kess has written 12 notes, most recently “a”, “b” and “c”.\n25 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 2,
      subject: 'subject-b',
      text: 'Dev sample: Iris Kess.\n\nIris Kess has written 12 notes, most recently “a”, “b” and “c”.\n25 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.',
    },
    {
      type: 'dev-sample',
      example: 2,
      subject: 'subject-c',
      text: "Iris Kess's dev sample.\n\nIris Kess has written 12 notes, most recently “a”, “b” and “c”.\nThe galaxy has 25 Commanders in it.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 3,
      subject: 'subject-a',
      text: "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW's dev sample.\n\nWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW has written 9,999,999 notes, most recently “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”, “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW” and “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”.\n25 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
    {
      type: 'dev-sample',
      example: 3,
      subject: 'subject-b',
      text: 'Dev sample: WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.\n\nWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW has written 9,999,999 notes, most recently “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”, “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW” and “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”.\n25 Commanders share this galaxy.\n\nThis is sample text for the template engine; real text types arrive with their features.',
    },
    {
      type: 'dev-sample',
      example: 3,
      subject: 'subject-c',
      text: "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW's dev sample.\n\nWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW has written 9,999,999 notes, most recently “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”, “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW” and “WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW”.\nThe galaxy has 25 Commanders in it.\n\nThis is sample text for the template engine; real text types arrive with their features.",
    },
  ],
} as const;
