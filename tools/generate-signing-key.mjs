// Makes a new Ed25519 key for signing access tokens (AR-0025), with Node's built-in crypto.
//
//   npm run auth:keygen
//
// Prints the private key (the ACCESS_TOKEN_SIGNING_KEY setting: .env locally, the Render dashboard
// when deployed) and its public half (for ACCESS_TOKEN_PREVIOUS_KEYS during a later rotation).
// Nothing is written to disk. Each environment gets its own key; never commit one.

import { generateKeyPairSync, randomBytes } from 'node:crypto';

const day = new Date().toISOString().slice(0, 10);
const kid = `at-${day}-${randomBytes(3).toString('hex')}`;
const { privateKey } = generateKeyPairSync('ed25519');
const jwk = privateKey.export({ format: 'jwk' });
const signing = { kty: 'OKP', crv: 'Ed25519', x: jwk.x, d: jwk.d, kid };
const publicKey = { kty: 'OKP', crv: 'Ed25519', x: jwk.x, kid };

process.stdout.write(
  [
    '# The signing key. Keep it secret: .env locally, the Render dashboard when deployed.',
    `ACCESS_TOKEN_SIGNING_KEY=${JSON.stringify(signing)}`,
    '',
    '# Its public half, only needed when rotating: list it in the next ACCESS_TOKEN_PREVIOUS_KEYS.',
    `# ${JSON.stringify(publicKey)}`,
    '',
  ].join('\n'),
);
