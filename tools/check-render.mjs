// Checks the Render blueprint (AR-0023, AR-0060, AR-0376) without new dependencies: it must parse as YAML
// (Prettier's YAML parser, already a dev dependency) and keep the settings each service's deploy
// relies on. CI runs it in the lint job; `npm run check:render` runs it locally.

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

/** Each service's lines, by name: the blocks that start with `  - type:` under `services:`. */
function services() {
  const blocks = new Map();
  const parts = source.split(/^(?=  - type: )/m).slice(1);
  for (const part of parts) {
    const name = part.match(/^\s+name:\s*(\S+)/m)?.[1];
    if (name !== undefined) blocks.set(name, part);
  }
  return blocks;
}

/** A `key: value` line in a block, ignoring indentation, quotes and trailing comments. */
function valueOf(block, key) {
  const match = block.match(new RegExp(`^\\s*-?\\s*${key}:\\s*'?([^'#\\n]*?)'?\\s*(#.*)?$`, 'm'));
  return match?.[1];
}

function expectValues(name, block, required) {
  for (const [key, expected] of Object.entries(required)) {
    const actual = valueOf(block, key);
    if (actual !== expected)
      errors.push(`${name}: ${key} must be "${expected}" (found ${actual ?? 'nothing'}).`);
  }
}

const all = services();
const api = all.get('astral-reach-api');

/** The value of an env var set in the file (`- key: NAME` then `value: …`), if any. */
function envValue(block, key) {
  const match = block.match(new RegExp(`- key: ${key}\\n\\s+value:\\s*'?([^'#\\n]*?)'?\\s*$`, 'm'));
  return match?.[1];
}

if (api === undefined) errors.push('The astral-reach-api service must be declared.');
else {
  expectValues('astral-reach-api', api, {
    type: 'web',
    runtime: 'node',
    plan: 'free',
    branch: 'main',
    autoDeployTrigger: 'checksPass',
    healthCheckPath: '/health',
    startCommand: 'node apps/api/dist/main.js',
  });
  // The service builds and serves the web app too (AR-0376, 0117).
  const build = valueOf(api, 'buildCommand') ?? '';
  if (!/npx nx run-many -t build -p api web\b/.test(build))
    errors.push('astral-reach-api: buildCommand must build the API and the web app with Nx.');
  if (!/^\s+- apps\/web\/\*\*\s*$/m.test(api))
    errors.push('astral-reach-api: buildFilter must include apps/web/**.');
  const expectedEnv = {
    WEB_APP_DIR: 'apps/web/dist',
    WEB_ORIGIN: 'https://astral-reach-api.onrender.com',
    TRUST_PROXY_HOPS: '3',
  };
  for (const [key, expected] of Object.entries(expectedEnv)) {
    const actual = envValue(api, key);
    if (actual !== expected)
      errors.push(`astral-reach-api: ${key} must be "${expected}" (found ${actual ?? 'nothing'}).`);
  }
  // Secrets are set in the dashboard: each must be `sync: false`, never a value in the file.
  for (const secret of ['MONGODB_URI', 'ACCESS_TOKEN_SIGNING_KEY']) {
    const block = api.match(new RegExp(`- key: ${secret}\\n(\\s+\\S.*\\n?)`, 'm'));
    if (!block) errors.push(`astral-reach-api: ${secret} must be declared.`);
    else if (!/^\s+sync: false\s*$/.test(block[1] ?? '')) {
      errors.push(
        `astral-reach-api: ${secret} must be "sync: false" (set in the Render dashboard, never committed).`,
      );
    }
  }
}

// The API serves the web app (0117): a second service would bring back the extra proxy hops.
for (const name of all.keys()) {
  if (name !== 'astral-reach-api')
    errors.push(`${name}: only astral-reach-api is expected; the API serves the web app (0117).`);
}

if (/"d"\s*:/.test(source)) errors.push(`${FILE} must not contain a private key.`);
if (/mongodb(\+srv)?:\/\//.test(source))
  errors.push(`${FILE} must not contain a connection string.`);

if (errors.length > 0) {
  console.error(`Render blueprint check failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('Render blueprint check passed.');
