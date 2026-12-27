// Checks that a production web build leaves the dev tools out entirely (AR-0061): the debug panel
// and the dev API it calls exist only in dev builds, removed at build time rather than hidden. The
// web build target runs it after `vite build`, so CI fails if any marker reaches the bundle.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] ?? 'apps/web/dist';

/** Strings that appear only in dev-only code: the panel's own text and the dev API's paths. */
const MARKERS = ['Debug panel', 'dev/clock', 'dev/scenarios', 'dev/galaxies', 'sign-in-as'];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const errors = [];
let checked = 0;
for (const file of files(DIST)) {
  if (!/\.(js|mjs|css|html)$/.test(file)) continue;
  checked += 1;
  const text = readFileSync(file, 'utf8');
  for (const marker of MARKERS) {
    if (text.includes(marker)) errors.push(`${file} contains dev-only code ("${marker}").`);
  }
}

if (checked === 0) errors.push(`${DIST} has no built files to check; run the web build first.`);
if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
console.log(`Checked ${checked} built files in ${DIST}: no dev-only code.`);
