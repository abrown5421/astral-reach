// The "conventions" CI check (docs/procedures/pull-requests.md#ci-checks).
// Reads PR_TITLE, PR_BODY, PR_BRANCH, BASE_SHA and HEAD_SHA from the environment.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import {
  checkBranch,
  checkCommitSubject,
  checkPrTitle,
  ticketNumberFromTitle,
} from './conventions.mjs';

const { PR_TITLE = '', PR_BODY = '', PR_BRANCH = '', BASE_SHA = '', HEAD_SHA = '' } = process.env;
const errors = [];

errors.push(...checkPrTitle(PR_TITLE));
errors.push(...checkBranch(PR_BRANCH));

if (BASE_SHA && HEAD_SHA) {
  const subjects = execFileSync('git', ['log', '--format=%s', `${BASE_SHA}..${HEAD_SHA}`], {
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const subject of subjects) errors.push(...checkCommitSubject(subject));
}

const REQUIRED_SECTIONS = [
  '## Ticket',
  '## What changed',
  '## How it was tested',
  '## Frontend changes',
];
for (const section of REQUIRED_SECTIONS) {
  if (!PR_BODY.includes(section))
    errors.push(`PR description is missing the "${section}" section.`);
}

const ticket = ticketNumberFromTitle(PR_TITLE);
if (ticket) {
  // A ticket PR sets the ticket Done, which moves it to docs/tickets/done/ (complete-ticket.mjs).
  const files = ['docs/tickets', 'docs/tickets/done']
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir).map((f) => `${dir}/${f}`))
    .filter((path) => path.split('/').pop().startsWith(`AR-${ticket}-`));
  if (files.length !== 1) {
    errors.push(
      `Expected one ticket file for AR-${ticket} in docs/tickets (found ${files.length}).`,
    );
  } else if (!PR_BODY.includes(`(${files[0]})`)) {
    errors.push(`PR description must link the ticket: Ticket: [AR-${ticket}](${files[0]})`);
  }
  if (!PR_BRANCH.includes(`-ar-${ticket}`))
    errors.push(`Branch ${PR_BRANCH} doesn't carry ticket AR-${ticket}.`);
}

if (errors.length > 0) {
  console.error(errors.map((e) => `- ${e}`).join('\n'));
  process.exit(1);
}
console.log('Conventions check passed.');
