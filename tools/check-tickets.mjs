// Checks docs/tickets and docs/tickets/done: template sections, canon links, dependencies (exist,
// no cycles), branch names, broken links, that Done tickets (and only they) live in done/ and link
// their PR, and that
// the board lists every ticket. Run in CI and locally.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const DIR = 'docs/tickets';
const SECTIONS = [
  '## Context',
  '## Requirements',
  '## Acceptance criteria',
  '## Test plan',
  '## Out of scope',
  '## Notes',
];
const BRANCH =
  /^(feat|fix|docs|chore|refactor|test|build|ci|perf)-ar-\d{4}(-part-\d+)?(-[a-z0-9]+)+$/;

const DONE_DIR = join(DIR, 'done');
const ticketFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /^AR-\d{4}-.*\.md$/.test(f))
        .map((f) => [f.slice(0, 7), join(dir, f)])
    : [];
const entries = [...ticketFiles(DIR), ...ticketFiles(DONE_DIR)];
const files = Object.fromEntries(entries);
const errors = [];
const deps = {};
const field = (text, name) => new RegExp(`^\\| ${name} \\| (.*) \\|$`, 'm').exec(text)?.[1] ?? null;

for (const [id] of entries) {
  if (entries.filter(([other]) => other === id).length > 1)
    errors.push(`${id}: more than one file`);
}

for (const [id, file] of Object.entries(files)) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\]\(([^)#]+\.md)/g)) {
    if (!existsSync(normalize(join(dirname(file), m[1]))))
      errors.push(`${file}: broken link ${m[1]}`);
  }
  const done = field(text, 'Status') === 'Done';
  const inDone = dirname(file) === DONE_DIR;
  if (done && !inDone) errors.push(`${file}: Done tickets belong in ${DONE_DIR}`);
  if (!done && inDone) errors.push(`${file}: only Done tickets belong in ${DONE_DIR}`);
  if (
    done &&
    !/^\| PR \| \[#(\d+)\]\(https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\1\) \|$/m.test(text)
  )
    errors.push(`${file}: Done tickets link their PR (npm run ticket:done -- ${id} --pr <number>)`);
  const canon = field(text, 'Canon') ?? '';
  if (!canon.includes('lore/') && !canon.includes('CLAUDE')) errors.push(`${file}: no canon link`);
  deps[id] = (field(text, 'Depends on') ?? '').match(/AR-\d{4}/g) ?? [];
  for (const d of deps[id]) if (!files[d]) errors.push(`${file}: missing dependency ${d}`);
  for (const s of SECTIONS) if (!text.includes(s)) errors.push(`${file}: missing ${s}`);
  const branch = /^\| Branch \| `([^`]*)` \|$/m.exec(text)?.[1] ?? '';
  if (!BRANCH.test(branch) || branch.length > 100) errors.push(`${file}: bad branch ${branch}`);
  else if (!branch.includes(`-ar-${id.slice(3)}`)) errors.push(`${file}: branch number mismatch`);
}

const state = {};
function visit(id, path) {
  if (state[id] === 1) return errors.push(`dependency cycle: ${[...path, id].join(' -> ')}`);
  if (state[id] === 2) return;
  state[id] = 1;
  for (const d of deps[id] ?? []) visit(d, [...path, id]);
  state[id] = 2;
}
Object.keys(deps).forEach((id) => visit(id, []));

const board = readFileSync(join(DIR, 'README.md'), 'utf8');
for (const m of board.matchAll(/\]\(([^)#]+\.md)/g)) {
  if (!existsSync(normalize(join(DIR, m[1])))) errors.push(`board: broken link ${m[1]}`);
}
for (const id of Object.keys(files)) if (!board.includes(id)) errors.push(`board is missing ${id}`);
for (const id of new Set(board.match(/AR-\d{4}/g) ?? [])) {
  if (!files[id]) errors.push(`board lists unknown ${id}`);
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Tickets check passed (${Object.keys(files).length} tickets).`);
