// Checks the Render blueprint (AR-0023) without new dependencies: it must parse as YAML (Prettier's
// YAML parser, already a dev dependency) and keep the settings the deploy relies on. CI runs it in
// the lint job; `npm run check:render` runs it locally.

import { readFileSync } from 'node:fs';
import { format } from 'prettier';

const FILE = process.argv[2] ?? 'render.yaml';
const source = readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
const errors = [];

try {
  await format(source, { parser: 'yaml', filepath: FILE });
} catch (error) {
  errors.push(`${FILE} is not valid YAML: ${error instanceof Error ? error.message : error}`);
}

/** A `key: value` line, ignoring indentation, quotes and trailing comments. */
function valueOf(key) {
  const match = source.match(new RegExp(`^\\s*-?\\s*${key}:\\s*'?([^'#\\n]*?)'?\\s*(#.*)?$`, 'm'));
  return match?.[1];
}

const required = {
  type: 'web',
  runtime: 'node',
  plan: 'free',
  branch: 'main',
  autoDeployTrigger: 'checksPass',
  healthCheckPath: '/health',
  startCommand: 'node apps/api/dist/main.js',
};
for (const [key, expected] of Object.entries(required)) {
  const actual = valueOf(key);
  if (actual !== expected)
    errors.push(`${key} must be "${expected}" (found ${actual ?? 'nothing'}).`);
}

// Secrets are set in the dashboard: each must be `sync: false`, never a value in the file.
for (const secret of ['MONGODB_URI', 'WEB_ORIGIN', 'ACCESS_TOKEN_SIGNING_KEY']) {
  const block = source.match(new RegExp(`- key: ${secret}\\n(\\s+\\S.*\\n?)`, 'm'));
  if (!block) errors.push(`${secret} must be declared.`);
  else if (!/^\s+sync: false\s*$/.test(block[1] ?? '')) {
    errors.push(`${secret} must be "sync: false" (set in the Render dashboard, never committed).`);
  }
}
if (/"d"\s*:/.test(source)) errors.push(`${FILE} must not contain a private key.`);
if (/mongodb(\+srv)?:\/\//.test(source))
  errors.push(`${FILE} must not contain a connection string.`);

if (errors.length > 0) {
  console.error(`Render blueprint check failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('Render blueprint check passed.');
