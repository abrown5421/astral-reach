// Used by .githooks/pre-push. Git passes "<local ref> <local sha> <remote ref> <remote sha>" lines on stdin.
// Rejects pushes to main (except the very first push of the initial commit) and bad branch names.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkBranch } from './conventions.mjs';

const ZERO = /^0+$/;
const lines = readFileSync(0, 'utf8').split(/\r?\n/).filter(Boolean);
const errors = [];

for (const line of lines) {
  const [localRef, localSha, remoteRef, remoteSha] = line.split(' ');
  if (!remoteRef?.startsWith('refs/heads/') || ZERO.test(localSha ?? '')) continue; // tags, deletions
  const branch = remoteRef.slice('refs/heads/'.length);

  if (branch === 'main') {
    // The one allowed push: main doesn't exist on the remote yet and holds only the initial commit.
    const commits = Number(
      execFileSync('git', ['rev-list', '--count', localSha], { encoding: 'utf8' }).trim(),
    );
    if (!(ZERO.test(remoteSha ?? '') && commits === 1)) {
      errors.push('Pushing to main is not allowed; main only changes through pull requests.');
    }
    continue;
  }

  errors.push(...checkBranch(branch));
  if (localRef && localRef !== `refs/heads/${branch}`) {
    errors.push(...checkBranch(localRef.replace('refs/heads/', '')));
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error('See docs/procedures/version-control.md');
  process.exit(1);
}
