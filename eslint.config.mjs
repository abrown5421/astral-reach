// ESLint flat config for the whole workspace.
// Module boundaries (0075): `sim` imports nothing from the workspace; apps may import `sim`, never each other.
import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', '.nx/**', 'docs/**'],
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
          ],
        },
      ],
    },
  },
  {
    // packages/sim is pure and deterministic (CLAUDE.md architecture rules 1 and 5).
    files: ['packages/sim/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Use the seeded Rng (createRng), never Math.random.',
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'Date',
          message: 'The sim never reads the clock: pass the time in as an argument.',
        },
        {
          name: 'performance',
          message: 'The sim never reads the clock: pass the time in as an argument.',
        },
      ],
    },
  },
  {
    files: ['tools/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
  prettier,
);
