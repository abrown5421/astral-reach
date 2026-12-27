// ESLint flat config for the whole workspace.
// Module boundaries (0075): `sim` imports nothing from the workspace; apps may import `sim`, never each other.
// The browser tests (`web-e2e`) import nothing from the workspace.
import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';

const SIM_CLOCK = 'The sim never reads the clock: the time is passed in as an argument.';
const SIM_RANDOM = 'Use the seeded Rng (createRng) for randomness.';
const SIM_TIMERS =
  'The sim has no real timers: use the lazy timer engine (scheduleTimer/advanceTo).';
const SIM_HOST = 'The sim runs anywhere: no Node or browser APIs.';
const SIM_IMPORTS = 'packages/sim imports only zod and its own files (relative paths).';
const WEB_NO_SIM_STATE =
  'The web app never runs the sim to change state: it shows views and sends commands (CLAUDE.md architecture rule 3).';
const API_CLOCK =
  'Read the time through serverNow() (apps/api/src/clock.ts) so the dev clock applies (AR-0014).';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      '.nx/**',
      'docs/**',
      // Deliberately breaks the sim purity rules; linted only by its own test (AR-0012).
      'packages/sim/lint/purity.fixture.ts',
      'apps/api/lint/clock.fixture.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: { '@nx': nx },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: [],
          depConstraints: [
            { sourceTag: 'scope:sim', onlyDependOnLibsWithTags: ['scope:sim'] },
            { sourceTag: 'scope:api', onlyDependOnLibsWithTags: ['scope:sim'] },
            { sourceTag: 'scope:web', onlyDependOnLibsWithTags: ['scope:sim'] },
            // Browser tests drive the running apps over HTTP and import none of the workspace.
            { sourceTag: 'scope:e2e', onlyDependOnLibsWithTags: [] },
          ],
        },
      ],
    },
  },
  {
    // packages/sim is pure and deterministic (CLAUDE.md architecture rules 1 and 5; AR-0012).
    // No clock, no randomness outside the seeded Rng, no Node or browser APIs. The API passes the
    // time in (including any dev clock offset), so the sim never knows it is being offset.
    files: ['packages/sim/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: SIM_RANDOM },
        { object: 'Date', property: 'now', message: SIM_CLOCK },
        { object: 'performance', property: 'now', message: SIM_CLOCK },
        { object: 'globalThis', message: SIM_HOST },
      ],
      'no-restricted-globals': [
        'error',
        ...['Date', 'performance'].map((name) => ({ name, message: SIM_CLOCK })),
        ...['crypto'].map((name) => ({ name, message: SIM_RANDOM })),
        ...[
          'setTimeout',
          'setInterval',
          'setImmediate',
          'clearTimeout',
          'clearInterval',
          'clearImmediate',
          'queueMicrotask',
        ].map((name) => ({ name, message: SIM_TIMERS })),
        ...[
          'globalThis',
          'global',
          'self',
          'window',
          'document',
          'navigator',
          'location',
          'localStorage',
          'sessionStorage',
          'fetch',
          'XMLHttpRequest',
          'WebSocket',
          'process',
          'Buffer',
          'require',
          'module',
          '__dirname',
          '__filename',
        ].map((name) => ({ name, message: SIM_HOST })),
      ],
    },
  },
  {
    // Imports: Zod and relative paths only (tests may also import Vitest).
    files: ['packages/sim/**/*.ts'],
    ignores: ['packages/sim/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!zod$|\\.{1,2}/)', message: SIM_IMPORTS }] },
      ],
    },
  },
  {
    files: ['packages/sim/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!zod$|vitest$|\\.{1,2}/)', message: SIM_IMPORTS }] },
      ],
    },
  },
  {
    // The API reads the clock only through serverNow() in apps/api/src/clock.ts (AR-0014), so the
    // dev clock offset reaches every request and production stays on real time. Tests are exempt.
    files: ['apps/api/**/*.ts'],
    ignores: ['apps/api/src/clock.ts', 'apps/api/**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: API_CLOCK },
        { object: 'performance', property: 'now', message: API_CLOCK },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: API_CLOCK },
        { selector: "CallExpression[callee.name='Date']", message: API_CLOCK },
        {
          selector: "MemberExpression[object.property.name='Date'][property.name='now']",
          message: API_CLOCK,
        },
      ],
    },
  },
  {
    // The time-scale ratio and calendar numbers live only in time/constants.ts (CLAUDE.md
    // architecture rule 10, AR-0003). Fixtures hold arbitrary generated numbers and are exempt.
    files: ['packages/sim/**/*.ts'],
    ignores: ['packages/sim/src/time/constants.ts', 'packages/sim/**/fixtures/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[365, 8760, 525600, 31536000, 31536000000, 86400000].map((value) => ({
          selector: `Literal[value=${value}]`,
          message: `${value} encodes the game time scale or calendar: import it from time/constants.ts.`,
        })),
      ],
    },
  },
  {
    // The web app (AR-0048): React hooks rules, and no sim function that changes game state. The
    // one request path runs those on the API (CLAUDE.md architecture rule 3).
    files: ['apps/web/**/*.ts', 'apps/web/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@astral-reach/sim',
              importNames: [
                'applyCommand',
                'applyAction',
                'applyChanges',
                'runHandler',
                'advanceTo',
                'scheduleTimer',
                'cancelTimer',
                'createGalaxyState',
                'runScenario',
              ],
              message: WEB_NO_SIM_STATE,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tools/**/*.mjs', 'packages/sim/lint/**/*.mjs', 'apps/api/lint/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', URL: 'readonly' },
    },
  },
  prettier,
);
