// Checks the Postman collection and environments (AR-0047) without Postman or any new dependency:
// - every file in tools/postman parses as JSON;
// - every request has a method and a URL on `{{baseUrl}}`;
// - no secrets: environment values marked `secret` are empty, and no file holds anything shaped
//   like a token (a JWT) or a MongoDB connection string;
// - every route the API registers (apps/api/src/routes) has at least one request (Definition of
//   Done: each API ticket adds its routes).
// CI runs it in the lint job; `npm run check:postman` runs it locally.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const POSTMAN = 'tools/postman';
const ROUTES = 'apps/api/src/routes';
/** Routers mounted under a prefix in app.ts; every other router uses full paths. */
const MOUNTED = { 'dev.ts': '/api/dev' };

const errors = [];
const files = readdirSync(POSTMAN).filter((file) => file.endsWith('.json'));
const parsed = {};
for (const file of files) {
  const text = readFileSync(join(POSTMAN, file), 'utf8');
  try {
    parsed[file] = JSON.parse(text);
  } catch (error) {
    errors.push(`${file} is not valid JSON: ${error instanceof Error ? error.message : error}`);
    continue;
  }
  if (/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/.test(text)) errors.push(`${file} holds a JWT.`);
  if (/mongodb(\+srv)?:\/\/[^"\s{]+/.test(text)) errors.push(`${file} holds a MongoDB URI.`);
}

const collectionFile = files.find((file) => file.endsWith('.postman_collection.json'));
if (collectionFile === undefined) errors.push('No collection in tools/postman.');
for (const file of files.filter((f) => f.endsWith('.postman_environment.json'))) {
  for (const value of parsed[file]?.values ?? []) {
    if (value.type === 'secret' && value.value !== '') {
      errors.push(`${file}: ${value.key} is a secret and must be empty in the file.`);
    }
  }
}

/** Every request in the collection: `METHOD /path/with/{{vars}}`. */
const requests = [];
function walk(items, trail) {
  for (const item of items ?? []) {
    if (Array.isArray(item.item)) {
      walk(item.item, [...trail, item.name]);
      continue;
    }
    const where = [...trail, item.name].join(' → ');
    const method = item.request?.method;
    const raw = typeof item.request?.url === 'string' ? item.request.url : item.request?.url?.raw;
    if (typeof method !== 'string' || typeof raw !== 'string') {
      errors.push(`${where}: a request needs a method and a URL.`);
      continue;
    }
    if (!raw.startsWith('{{baseUrl}}/'))
      errors.push(`${where}: the URL must start with {{baseUrl}}/.`);
    requests.push({ method, path: raw.slice('{{baseUrl}}'.length).split('?')[0] });
  }
}
if (collectionFile !== undefined && parsed[collectionFile]) walk(parsed[collectionFile].item, []);

/** A route path or request path as a pattern: `:param` and `{{var}}` match one segment. */
const matches = (route, path) => {
  const a = route.split('/');
  const b = path.split('/');
  return (
    a.length === b.length &&
    a.every((part, i) => part.startsWith(':') || /^\{\{.+\}\}$/.test(b[i]) || part === b[i])
  );
};

for (const file of readdirSync(ROUTES).filter((f) => f.endsWith('.ts') && !f.includes('.test.'))) {
  const source = readFileSync(join(ROUTES, file), 'utf8');
  for (const match of source.matchAll(/router\.(get|post|patch|put|delete)\(\s*'([^']+)'/g)) {
    const method = match[1].toUpperCase();
    const route = `${MOUNTED[file] ?? ''}${match[2]}`;
    const covered = requests.some((r) => r.method === method && matches(route, r.path));
    if (!covered) errors.push(`No Postman request for ${method} ${route} (${file}).`);
  }
}

if (errors.length > 0) {
  console.error(`Postman check failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Postman check passed (${files.length} files, ${requests.length} requests).`);
