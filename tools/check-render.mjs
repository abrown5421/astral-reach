// Checks the Render blueprint (AR-0023, AR-0060) without new dependencies: it must parse as YAML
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
const web = all.get('astral-reach-web');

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
  // Secrets are set in the dashboard: each must be `sync: false`, never a value in the file.
  for (const secret of ['MONGODB_URI', 'WEB_ORIGIN', 'ACCESS_TOKEN_SIGNING_KEY']) {
    const block = api.match(new RegExp(`- key: ${secret}\\n(\\s+\\S.*\\n?)`, 'm'));
    if (!block) errors.push(`astral-reach-api: ${secret} must be declared.`);
    else if (!/^\s+sync: false\s*$/.test(block[1] ?? '')) {
      errors.push(
        `astral-reach-api: ${secret} must be "sync: false" (set in the Render dashboard, never committed).`,
      );
    }
  }
}

if (web === undefined) errors.push('The astral-reach-web static site must be declared.');
else {
  expectValues('astral-reach-web', web, {
    type: 'web',
    runtime: 'static',
    branch: 'main',
    autoDeployTrigger: 'checksPass',
    staticPublishPath: './apps/web/dist',
  });
  for (const key of ['plan', 'region', 'startCommand']) {
    if (valueOf(web, key) !== undefined)
      errors.push(`astral-reach-web: static sites don't take ${key}.`);
  }
  if (!/npx nx run web:build/.test(valueOf(web, 'buildCommand') ?? ''))
    errors.push('astral-reach-web: buildCommand must build the web app with Nx.');
  // The API rewrite (0091) must come before the app fallback, which would otherwise catch /api.
  const rewrites = [
    ...web.matchAll(/- type: rewrite\n\s+source: (\S+)\n\s+destination: (\S+)/g),
  ].map((m) => [m[1], m[2]]);
  const apiRule = rewrites.findIndex(
    ([s, d]) => s === '/api/*' && d === 'https://astral-reach-api.onrender.com/api/*',
  );
  const fallback = rewrites.findIndex(([s, d]) => s === '/*' && d === '/index.html');
  if (apiRule < 0) errors.push('astral-reach-web: /api/* must be rewritten to the API service.');
  if (fallback < 0) errors.push('astral-reach-web: /* must fall back to /index.html.');
  if (apiRule >= 0 && fallback >= 0 && fallback < apiRule)
    errors.push('astral-reach-web: the /api/* rewrite must come before the /* fallback.');
  const headers = [...web.matchAll(/- path: (\S+)\n\s+name: (\S+)\n\s+value: (.+)/g)].map(
    (m) => `${m[1]} ${m[2]}: ${m[3].trim()}`,
  );
  for (const header of [
    '/* Cache-Control: no-cache',
    '/assets/* Cache-Control: public, max-age=31536000, immutable',
  ]) {
    if (!headers.includes(header))
      errors.push(`astral-reach-web: the header "${header}" is missing.`);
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
