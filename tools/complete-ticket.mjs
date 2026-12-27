// Completes a ticket at step 9 of the development loop (docs/procedures/development-loop.md):
// sets Status to Done, records the PR link, ticks the acceptance criteria, moves the ticket to the
// board's Done section, moves the file to docs/tickets/done/ with `git mv`, and rewrites every
// relative markdown link in the repo that pointed at the old path (and the ticket's own links).
//
// Usage: node tools/complete-ticket.mjs AR-0042 --pr 17
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';

const TICKETS = 'docs/tickets';
const DONE = `${TICKETS}/done`;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'coverage', '.nx']);

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const id = args[0]?.toUpperCase();
const prIndex = args.indexOf('--pr');
const pr = prIndex >= 0 ? args[prIndex + 1] : undefined;
if (!id || !/^AR-\d{4}$/.test(id) || !pr || !/^\d+$/.test(pr)) {
  fail('Usage: node tools/complete-ticket.mjs AR-NNNN --pr <number>');
}

const file = readdirSync(TICKETS).find((f) => f.startsWith(`${id}-`) && f.endsWith('.md'));
if (!file) {
  if (existsSync(DONE) && readdirSync(DONE).some((f) => f.startsWith(`${id}-`))) {
    fail(`${id} is already in ${DONE}.`);
  }
  fail(`No ticket file for ${id} in ${TICKETS}.`);
}
const oldPath = `${TICKETS}/${file}`;
const newPath = `${DONE}/${file}`;

const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
const repo = /github\.com[:/](.+?)(\.git)?$/.exec(remote)?.[1];
if (!repo) fail(`Can't read the GitHub repo from origin (${remote}).`);
const prUrl = `https://github.com/${repo}/pull/${pr}`;

const toPosix = (p) => p.split('\\').join('/');
const LINK = /\]\(([^)\s]+)\)/g;

/** Rewrites relative links in `text` (read from `fromDir`) so they work from `toDir`, retargeting `oldPath` to `newPath`. */
function rewriteLinks(text, fromDir, toDir) {
  return text.replace(LINK, (match, target) => {
    if (/^[a-z]+:/i.test(target) || target.startsWith('#') || target.startsWith('/')) return match;
    const [path, anchor = ''] = target.split(/(?=#)/);
    let absolute = toPosix(relative('.', resolve(fromDir, path)));
    if (absolute === oldPath) absolute = newPath;
    if (fromDir === toDir && absolute === toPosix(relative('.', resolve(fromDir, path))))
      return match;
    let rewritten = posix.relative(toPosix(toDir), absolute) || '.';
    if (path.endsWith('/') && !rewritten.endsWith('/')) rewritten += '/';
    return `](${rewritten}${anchor})`;
  });
}

// 1. The ticket itself: status, PR, criteria, and its own links (it moves one folder down).
let ticket = readFileSync(oldPath, 'utf8');
// The PR row is empty (`| PR | |`) until now; match it however it's filled.
const PR_ROW = /^\| PR \|.*\|$/m;
if (!PR_ROW.test(ticket)) fail(`${oldPath} has no PR row.`);
ticket = ticket
  .replace(/^\| Status \| .* \|$/m, '| Status | Done |')
  .replace(PR_ROW, `| PR | [#${pr}](${prUrl}) |`)
  .replace(/^- \[ \] /gm, '- [x] ');
ticket = rewriteLinks(ticket, TICKETS, DONE);
writeFileSync(oldPath, ticket);

// 2. The board: move the ticket's line to the top of the Done section.
const boardPath = `${TICKETS}/README.md`;
let board = readFileSync(boardPath, 'utf8');
const lineMatch = new RegExp(`^- \\[${id}\\]\\(.*\\n`, 'm').exec(board);
if (!lineMatch) fail(`The board doesn't list ${id}.`);
board = board.replace(lineMatch[0], '');
board = board.replace(/^(### [^\n]+)\n(?=\n|### )/gm, '$1\n*(none)*\n');
board = board.replace(/^### Done\n(\*\(none\)\*\n)?/m, `### Done\n${lineMatch[0]}`);
writeFileSync(boardPath, board);

// 3. Move the file, keeping its history.
execFileSync('git', ['mv', oldPath, newPath]);

// 4. Every other markdown file: retarget links to the old path.
function* markdownFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* markdownFiles(join(dir, entry.name));
    } else if (entry.name.endsWith('.md')) {
      yield join(dir, entry.name);
    }
  }
}
let updated = 0;
for (const path of markdownFiles('.')) {
  if (toPosix(relative('.', path)) === newPath) continue;
  const text = readFileSync(path, 'utf8');
  const next = rewriteLinks(text, dirname(path), dirname(path));
  if (next !== text) {
    writeFileSync(path, next);
    updated++;
  }
}

console.log(
  `${id} is Done: moved to ${newPath}, PR ${prUrl}, links updated in ${updated} file(s).`,
);
