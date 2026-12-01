// ESLint 10 flat config for the whole monorepo (replaces the two ESLint 8
// `.eslintrc.cjs` files). ESLint 10 resolves the config from each linted
// file's directory upwards, so `npm run lint --workspace server` (which runs
// `eslint src` inside server/) and the root `lint:clients` both use this file.
//
//   server/**        hexagonal-architecture boundary rules (import-x)
//   client code      eslint:recommended + XSS sink ban
import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import globals from 'globals';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SERVER = join(ROOT, 'server');

/** Matches `x.innerHTML`, `x.outerHTML` and `x.insertAdjacentHTML(...)`, assigned or read. */
const HTML_INJECTION = [
  {
    selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]',
    message:
      'Do not use innerHTML/outerHTML/insertAdjacentHTML in client code (XSS); build DOM with el()/setText()/textContent. If truly needed, add an eslint-disable-next-line with a justification.',
  },
  {
    selector: 'MemberExpression[computed=true][property.value=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]',
    message: 'Do not use innerHTML/outerHTML/insertAdjacentHTML in client code (XSS).',
  },
];

/** Infrastructure packages the domain layer must not import (depend on ports instead). */
const DOMAIN_FORBIDDEN_PACKAGES = [
  { name: 'express', message: 'Domain code must not import express.' },
  { name: 'socket.io', message: 'Domain code must not import socket.io.' },
  { name: 'knex', message: 'Domain code must not import knex.' },
  { name: 'pg', message: 'Domain code must not import pg.' },
  { name: 'bcrypt', message: 'Domain code must not import bcrypt; depend on PasswordHasher.' },
  { name: 'jsonwebtoken', message: 'Domain code must not import jsonwebtoken; depend on TokenIssuer.' },
  { name: 'nodemailer', message: 'Domain code must not import nodemailer; depend on Mailer.' },
  { name: 'aws-sdk', message: 'Domain code must not import aws-sdk; depend on ScreenshotStore.' },
  { name: 'pino', message: 'Domain code must not import pino; depend on Logger.' },
  { name: 'pino-http', message: 'Domain code must not import pino-http.' },
];

const tsLanguageOptions = {
  parser: tsParser,
  ecmaVersion: 2022,
  sourceType: 'module',
};

export default [
  {
    ignores: [
      '**/dist/**',
      '**/dist-firefox/**',
      '**/dist-safari/**',
      '**/node_modules/**',
      '**/coverage/**',
      'e2e/**',
      'mobile-sdk/**',
      'loadtest/**',
      'extension/safari/**',
    ],
  },

  // ---------------------------------------------------------------- server
  // Only architecture rules here (same as before the migration): the server
  // is otherwise type-checked by tsc, not style-linted.
  {
    files: ['server/**/*.ts', 'server/**/*.tsx'],
    languageOptions: tsLanguageOptions,
    plugins: { 'import-x': importX },
    settings: {
      // NodeNext `.js` suffixes point at `.ts` sources; the TS resolver maps
      // both so no-restricted-paths can match adapter imports from domain code.
      'import-x/resolver-next': [createTypeScriptImportResolver({ project: join(SERVER, 'tsconfig.json') })],
    },
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: SERVER,
          zones: [
            {
              target: './src/domain',
              from: './src/adapters',
              message:
                'Domain code must not import adapters. Depend on a port interface declared under domain/<aggregate>/ports/ instead.',
            },
            {
              target: './src/domain',
              from: './src/composition',
              message: 'Domain code must not import the composition root.',
            },
            {
              target: './src/adapters/inbound',
              from: './src/adapters/outbound',
              message:
                'Inbound adapters must not import outbound adapters directly. Both layers depend on domain ports; the composition root wires them together.',
            },
            {
              target: './src/adapters/outbound',
              from: './src/adapters/inbound',
              message:
                'Outbound adapters must not import inbound adapters. Both layers depend on domain ports; the composition root wires them together.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['server/src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: DOMAIN_FORBIDDEN_PACKAGES,
          patterns: [
            { group: ['@aws-sdk/*'], message: 'Domain code must not import @aws-sdk/* packages; depend on ScreenshotStore.' },
          ],
        },
      ],
    },
  },

  // --------------------------------------------------------------- clients
  {
    files: [
      'dashboard/src/**/*.ts',
      'extension/src/**/*.ts',
      'extension/options/**/*.ts',
      'extension/popup/**/*.ts',
      'widget/src/**/*.ts',
      'mcp-server/src/**/*.ts',
      'shared/src/**/*.ts',
    ],
    ...js.configs.recommended,
    languageOptions: { ...tsLanguageOptions, globals: { ...globals.es2021, ...globals.browser } },
    rules: {
      ...js.configs.recommended.rules,
      // tsc is the authority on undefined identifiers and redeclarations
      // (core rules false-positive on DOM/ambient types and TS overloads).
      'no-undef': 'off',
      'no-redeclare': 'off',
      // Core `no-unused-vars` doesn't understand TS type positions; locals and
      // imports only, `_` convention, plus the HTMLElement*Map augmentations.
      'no-unused-vars': [
        'error',
        {
          args: 'none',
          varsIgnorePattern: '^(_|HTMLElement(TagName|Event)Map$)',
          caughtErrors: 'none',
          ignoreRestSiblings: true,
        },
      ],
      'no-restricted-syntax': ['error', ...HTML_INJECTION],
    },
  },
  {
    // Node-only workspace.
    files: ['mcp-server/src/**/*.ts'],
    languageOptions: { globals: { ...globals.es2021, ...globals.node } },
  },
  {
    // Shared code runs in both the browser and Node.
    files: ['shared/src/**/*.ts'],
    languageOptions: { globals: { ...globals.es2021, ...globals.browser, ...globals.node } },
  },
  {
    // Tests build fixtures with markup strings and use vitest/node globals; the
    // XSS rule targets shipped client code, not test scaffolding.
    files: ['**/*.test.ts', '**/*.test-d.ts', '**/__tests__/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'no-restricted-syntax': 'off' },
  },
];
