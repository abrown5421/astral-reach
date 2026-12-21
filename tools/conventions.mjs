// Shared naming rules for hooks and CI (docs/procedures/version-control.md, pull-requests.md).
// Hooks and CI import these same patterns so both layers enforce identical rules.

export const TYPES = ['feat', 'fix', 'docs', 'chore', 'refactor', 'test', 'build', 'ci', 'perf'];
const T = TYPES.join('|');

export const MAX_LENGTH = 100;

export const BRANCH_PATTERN = new RegExp(
  `^((${T})-ar-[0-9]{4}(-part-[0-9]+)?|ticketing)(-[a-z0-9]+)+$`,
);
export const COMMIT_PATTERN = new RegExp(`^(${T}|ticketing): [a-z0-9]+(-[a-z0-9]+)*$`);
export const PR_TITLE_PATTERN = new RegExp(
  `^((${T}): ar-[0-9]{4}(-part-[0-9]+)?(-[a-z0-9]+)+|ticketing: [a-z0-9]+(-[a-z0-9]+)*)$`,
);

/** GitHub appends " (#42)" to squash-merge subjects; that suffix is allowed on main. */
export const GITHUB_SUFFIX = / \(#[0-9]+\)$/;

function check(value, pattern, what) {
  const errors = [];
  if (value.length > MAX_LENGTH) errors.push(`${what} is longer than ${MAX_LENGTH} characters.`);
  if (!pattern.test(value)) errors.push(`${what} "${value}" doesn't match ${pattern}.`);
  return errors;
}

export const checkBranch = (name) => check(name, BRANCH_PATTERN, 'Branch name');
export const checkCommitSubject = (subject) =>
  check(subject.replace(GITHUB_SUFFIX, ''), COMMIT_PATTERN, 'Commit subject');
export const checkPrTitle = (title) => check(title, PR_TITLE_PATTERN, 'PR title');

/** "feat: ar-0042-start-survey" → "0042"; null for ticketing PRs. */
export function ticketNumberFromTitle(title) {
  const match = /^[a-z]+: ar-([0-9]{4})/.exec(title);
  return match ? match[1] : null;
}
