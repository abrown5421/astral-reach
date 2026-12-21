// Checks docs/tickets: template sections, canon links, dependencies (exist, no cycles),
// branch names, broken links, and that the board lists every ticket. Run in CI and locally.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, normalize } from 'node:path';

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

const files = Object.fromEntries(
  readdirSync(DIR)
    .filter((f) => /^AR-\d{4}-.*\.md$/.test(f))
    .map((f) => [f.slice(0, 7), f]),
);
const errors = [];
const deps = {};
const field = (text, name) => new RegExp(`^\\| ${name} \\| (.*) \\|$`, 'm').exec(text)?.[1] ?? null;

for (const [id, file] of Object.entries(files)) {
  const text = readFileSync(join(DIR, file), 'utf8');
  for (const m of text.matchAll(/\]\(([^)#]+\.md)/g)) {
    if (!existsSync(normalize(join(DIR, m[1])))) errors.push(`${file}: broken link ${m[1]}`);
  }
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
for (const id of Object.keys(files)) if (!board.includes(id)) errors.push(`board is missing ${id}`);
for (const id of new Set(board.match(/AR-\d{4}/g) ?? [])) {
  if (!files[id]) errors.push(`board lists unknown ${id}`);
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Tickets check passed (${Object.keys(files).length} tickets).`);
