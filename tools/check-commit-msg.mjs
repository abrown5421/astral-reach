// Used by .githooks/commit-msg: checks the subject line of a commit message file.
import { readFileSync } from 'node:fs';
import { checkCommitSubject } from './conventions.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node tools/check-commit-msg.mjs <commit-message-file>');
  process.exit(2);
}

const subject =
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((line) => line.trim() !== '' && !line.startsWith('#')) ?? '';

// Git's own merge and revert subjects are refused too: branches are rebased, never merged.
const errors = checkCommitSubject(subject);
if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error('Format: <type>: <kebab-description>  (see docs/procedures/version-control.md)');
  process.exit(1);
}
