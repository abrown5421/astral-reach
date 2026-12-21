// Run by `npm install` (the root "prepare" script): points git at the repo's .githooks folder.
// Does nothing outside a git repository (for example before the initial commit, or in CI).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.git')) {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks']);
  console.log('Git hooks enabled (.githooks).');
}
