// @ts-check

import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';
import importPlugin from 'eslint-plugin-import';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';

// No-new-occurrences gate for unsafe casts in package sources. Existing,
// reviewed occurrences carry an inline eslint-disable; test files and
// testkit-js are exempt (see the five `no-restricted-syntax` blocks below).
const unsafeCastSelectors = [
  {
    selector: "TSAsExpression[typeAnnotation.type='TSAnyKeyword'], TSTypeAssertion[typeAnnotation.type='TSAnyKeyword']",
    message: "Unsafe cast to 'any'. Use a precise type or a type guard instead; a reviewed exception needs an inline eslint-disable."
  },
  {
    selector: "TSAsExpression[typeAnnotation.type='TSUnknownKeyword'], TSTypeAssertion[typeAnnotation.type='TSUnknownKeyword']",
    message: "Unsafe cast to 'unknown'. Use a precise type or a type guard instead; a reviewed exception needs an inline eslint-disable."
  },
  {
    selector: "TSAsExpression[typeAnnotation.type='TSNeverKeyword'], TSTypeAssertion[typeAnnotation.type='TSNeverKeyword']",
    message: "Unsafe cast to 'never'. Use a precise type or a type guard instead; a reviewed exception needs an inline eslint-disable."
  }
];

// Package sources signal failure with a coded MidnightJsError subclass, so
// consumers can branch on `code` and `category` instead of parsing messages.
const PLAIN_THROW_MESSAGE =
  'Throw a MidnightJsError subclass with a registered code (see docs/adr/0017-error-codes-are-the-contract.md). ' +
  'General cases: InvalidArgumentError, ConfigurationError, EnvironmentUnsupportedError, InvariantViolationError.';
const PLAIN_ERROR = '/^(Error|TypeError|RangeError|AggregateError)$/';
const plainThrowSelectors = [
  {
    selector: `ThrowStatement > NewExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector: `ThrowStatement > CallExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector: `VariableDeclarator > NewExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector:
      "CallExpression[callee.object.name='Promise'][callee.property.name='reject'] > " +
      `NewExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector: `CallExpression[callee.name='reject'] > NewExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector: `CallExpression[callee.property.name='fail'] > NewExpression[callee.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  },
  {
    selector: `ClassDeclaration[superClass.name=${PLAIN_ERROR}]`,
    message: PLAIN_THROW_MESSAGE
  }
];

// The `./v8` subpath carries the previous-era ledger and its own WASM. Only
// `loadLedger8Protocol()` may reach it at runtime, so no consumer can grow a direct v8
// dependency that pulls that WASM into an eagerly-loaded module graph.
const LEDGER8_RUNTIME_MESSAGE =
  'Runtime v8 access only via loadLedger8Protocol() from @midnightntwrk/midnight-js-protocol.';

// Blocks dynamic `import(...)` of protocol/v8 (and any subpath under it) in
// both of its statically matchable forms: a plain string literal, and a
// template literal with no interpolation (`` `...protocol/v8` ``) that would
// otherwise slip past a Literal-only selector. A template literal WITH
// interpolation cannot be matched statically and is not covered here.
const ledger8DynamicImportSelectors = [
  {
    selector: "ImportExpression > Literal[value=/^@midnightntwrk\\/midnight-js-protocol\\/v8(?!\\/engine(\\/|$))(\\/|$)/]",
    message: `${LEDGER8_RUNTIME_MESSAGE} Dynamic imports of protocol/v8 are not allowed outside packages/protocol/src/.`
  },
  {
    selector:
      "ImportExpression > TemplateLiteral[quasis.length=1][quasis.0.value.raw=/^@midnightntwrk\\/midnight-js-protocol\\/v8(?!\\/engine(\\/|$))(\\/|$)/]",
    message: `${LEDGER8_RUNTIME_MESSAGE} Dynamic imports of protocol/v8 are not allowed outside packages/protocol/src/.`
  }
];

// The engine's heavy chunk is reachable only through loadLedger8Engine(); the
// gate mirrors the v8 pair above, on the `./v8/engine` subpath.
const ENGINE_RUNTIME_MESSAGE =
  'Runtime engine access only via loadLedger8Engine() from @midnightntwrk/midnight-js-protocol.';

const engineDynamicImportSelectors = [
  {
    selector: "ImportExpression > Literal[value=/^@midnightntwrk\\/midnight-js-protocol\\/v8\\/engine(\\/|$)/]",
    message: `${ENGINE_RUNTIME_MESSAGE} Dynamic imports of protocol/v8/engine are not allowed outside packages/protocol/src/.`
  },
  {
    selector:
      "ImportExpression > TemplateLiteral[quasis.length=1][quasis.0.value.raw=/^@midnightntwrk\\/midnight-js-protocol\\/v8\\/engine(\\/|$)/]",
    message: `${ENGINE_RUNTIME_MESSAGE} Dynamic imports of protocol/v8/engine are not allowed outside packages/protocol/src/.`
  }
];

// An `=== 'v8'` branch keeps compiling when an era is added, and its else-branch
// silently takes the new era. Branch on an era with a `switch` closed by
// `assertNever` instead. Exempt: packages/protocol/src/ (it owns the era list),
// package test folders and testkit-js.
const ERA_COMPARISON_MESSAGE =
  'Do not compare an era with a literal. Use a `switch` closed by `assertNever` from utils, so a new era is a compile error; a reviewed exception needs an inline eslint-disable with the reason.';
const ERA_COMPARISON = 'BinaryExpression[operator=/^[!=]==?$/]';
const ERA_LITERAL = 'Literal[value=/^v[0-9]+$/]';
const eraComparisonSelectors = [
  { selector: `${ERA_COMPARISON} > ${ERA_LITERAL}`, message: ERA_COMPARISON_MESSAGE },
  { selector: `${ERA_COMPARISON} > :matches(TSAsExpression, TSSatisfiesExpression) > ${ERA_LITERAL}`, message: ERA_COMPARISON_MESSAGE },
  {
    selector: `${ERA_COMPARISON} > TemplateLiteral[quasis.length=1] > TemplateElement[value.raw=/^v[0-9]+$/]`,
    message: ERA_COMPARISON_MESSAGE
  }
];

// Shared file scopes for the v8 and unsafe-cast gates below -- both the
// `@typescript-eslint/no-restricted-imports` block and the four
// `no-restricted-syntax` blocks. They exempt different files, so the globs are
// named once and reused rather than restated.
const PACKAGE_SOURCE_GLOBS = ['packages/**/*.ts', 'packages/**/*.tsx', 'packages/**/*.mts'];
const PACKAGE_TEST_GLOBS = ['packages/*/src/test/**/*.ts', 'packages/*/src/test/**/*.tsx', 'packages/*/src/test/**/*.mts'];
const PACKAGE_TEST_DIRS = 'packages/*/src/test/**';
const PROTOCOL_SOURCE_DIRS = 'packages/protocol/src/**';
// The compact CLI is not a runtime API.
const PLAIN_THROW_EXEMPT_DIRS = ['packages/compact/**'];

// Generic hygiene: applies everywhere, since a dist import is wrong in any
// package regardless of who owns the module being imported.
const distImportPattern = {
  group: ['**/dist/**', './dist/**', '../dist/**'],
  message: 'Direct imports from dist folders are not allowed. Use source files instead.'
};

// Version-identity gate: `packages/protocol` is the single place that pins a
// ledger/runtime version, so everything under `packages/` reaches those
// through it. Scoped to `packages/` only -- testkit-js is deliberately exempt,
// like it is for the unsafe-cast gate below: fixtures and cross-version test
// doubles legitimately need a specific version in hand.
const protocolImportPatterns = [
  {
    group: ['@midnight-ntwrk/ledger-v*', '@midnightntwrk/ledger-v*'],
    message:
      'Import from @midnightntwrk/midnight-js-protocol/v10 (or /v9 for ledger 9, or `import type` from /v8 for ledger 8) instead. Only packages/protocol/src/ may import from ledger directly.'
  },
  {
    // The eras' runtimes are separate PACKAGES, so the group has to name them:
    // the bare `@midnight-ntwrk/compact-runtime` was retired when ledger 9 moved
    // to `compact-runtime-v1`, and naming it alone gated nothing that still exists.
    group: ['@midnight-ntwrk/compact-runtime', '@midnightntwrk/compact-runtime-v*'],
    message:
      'Import from @midnightntwrk/midnight-js-protocol/v10/compact-runtime (or /v9/compact-runtime for ledger 9) instead. Only packages/protocol/src/ may import from compact-runtime directly.'
  },
  {
    group: ['@midnight-ntwrk/compact-js', '@midnight-ntwrk/compact-js/*', '@midnightntwrk/compact-js', '@midnightntwrk/compact-js/*'],
    message:
      'Import from @midnightntwrk/midnight-js-protocol/v10/compact-js (or /v9/compact-js for ledger 9) instead. Only packages/protocol/src/ may import from compact-js directly.'
  },
  {
    group: ['@midnight-ntwrk/onchain-runtime-v*', '@midnightntwrk/onchain-runtime-v*'],
    message:
      'Import from @midnightntwrk/midnight-js-protocol/v10/onchain-runtime (or /v9/onchain-runtime for ledger 9) instead. Only packages/protocol/src/ may import from onchain-runtime directly.'
  },
  {
    group: ['@midnight-ntwrk/platform-js', '@midnight-ntwrk/platform-js/*', '@midnightntwrk/platform-js', '@midnightntwrk/platform-js/*'],
    message:
      'Import from @midnightntwrk/midnight-js-protocol/platform-js instead. Only packages/protocol/src/ may import from platform-js directly.'
  },
  {
    group: ['compact-runtime-ledger8'],
    message:
      'The ledger 8 (pre-fork) compact-runtime@0.16 glue is a packages/protocol/src/ implementation detail. Use loadLedger8Engine() from @midnightntwrk/midnight-js-protocol instead.'
  }
];

export default tseslint.config(
  {
    // A stale eslint-disable hides nothing but suggests it still does; fail
    // the lint so it gets removed (or the regression it masked gets fixed).
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    }
  },
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/.rollup.cache/**',
      '**/gen/**',
      '**/generated/**',
      '**/managed/**',
      '**/compiled/**',
      // Generated by the consumer smoke: packed tarballs. The persona installs
      // themselves live outside the repository, so they need no ignore.
      'e2e-tests/consumer/.tarballs/**',
      // Generated by `e2e-tests/consumer/build-ledger8-twins.mjs`: contract modules the
      // pre-fork `compactc` emitted. Codegen, and from a compiler this repo does
      // not control -- the `**/compiled/**` entry above covers the current-era
      // equivalents for the same reason.
      'e2e-tests/consumer/.retained/**',
      // Generated by `yarn compact-ledger8`: the same pre-fork codegen, committed
      // beside the current-era artifacts.
      // @see docs/architecture/ledger8-coverage.md
      'testkit-js/testkit-js-e2e/src/contract/compiled-ledger8/**',
      // Generated by `yarn compact-ledger10`: the current compiler's ledger 10 codegen.
      'testkit-js/testkit-js-e2e/src/contract/compiled-ledger10/**',
      // Checkouts of this same repository, which `.gitignore` already excludes.
      // Linting them offers a second copy of every source file and, because each
      // carries its own `tsconfig.json`, leaves the type-aware parser with several
      // candidate roots and no way to choose -- every file then fails to parse.
      '.worktrees/**',
      '**/*.d.ts',
      '**/node_modules/**',
      '**/.yarn/**',
      '**/coverage/**',
      '**/tmp/**',
      '**/temp/**',
      '**/reports/**',
      '**/*.json',
      'packages/compact/src/run-compactc.cjs',
      'scripts/**',
      'yarn.config.cjs',
      '.versionrc.js',
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...tseslint.configs.stylistic,
  {
    // `.github/scripts` holds plain Node ESM entry points that CI runs straight
    // off disk. They were ignored outright, which left the workflow-permissions
    // gate -- a script whose whole job is to catch a silent CI fault -- with no
    // lint of its own. Linting them only needs the Node globals declared; the
    // typed rules below are all scoped to `packages/` and never match here.
    files: ['.github/scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly'
      }
    }
  },
  {
    files: ['packages/**/*.ts', 'packages/**/*.tsx', 'packages/**/*.mts', 'testkit-js/**/*.ts'],
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      import: importPlugin,
      'simple-import-sort': simpleImportSort,
      'unused-imports': unusedImports
    },
    settings: {
      'import/parsers': {
        '@typescript-eslint/parser': ['.ts']
      },
      'import/resolver': {
        typescript: {
          alwaysTryTypes: false,
          project: ['tsconfig.json', 'packages/*/tsconfig.json', 'testkit-js/*/tsconfig.json'],
          noWarnOnMultipleProjects: true
        }
      }
    },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        {
          'vars': 'all',
          'varsIgnorePattern': '^_',
          'args': 'after-used',
          'argsIgnorePattern': '^_'
        }
      ],
      'object-curly-newline': ['error', {
        'ImportDeclaration': 'never'
      }],
      'object-property-newline': ['error', {
        'allowAllPropertiesOnSameLine': true
      }],
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/explicit-member-accessibility': 'off',
      '@typescript-eslint/no-object-literal-type-assertion': 'off',
      '@typescript-eslint/prefer-interface': 'off',
      '@typescript-eslint/camelcase': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-require-imports': 'error',
      '@typescript-eslint/no-use-before-define': ['error'],
      '@typescript-eslint/no-shadow': ['error'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-definitions': 'off',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          'fixStyle': 'inline-type-imports'
        }
      ],
      '@typescript-eslint/no-namespace': [
        'error',
        // Ensure that we allow namespace declarations to support Effect style typing.
        {
          'allowDeclarations': true
        }
      ],
      'no-shadow': 'off',
      'prefer-destructuring': 'off',
      'no-use-before-define': 'off',
      'import/prefer-default-export': 'off',
      'import/no-default-export': 'off',
      'import/extensions': 'off',
      'import/no-unresolved': 'error',
      'import/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: [
            '**/test/**',
            '**/__tests__/**',
            '**/*.test.ts',
            '**/*.spec.ts',
            '**/rollup.config.*',
            '**/vitest.config.*',
            '**/vitest.*.config.*'
          ],
          optionalDependencies: false,
          peerDependencies: true
        }
      ],
      'max-classes-per-file': 'off',
      'lines-between-class-members': 'off',
      'no-restricted-imports': ['error', { patterns: [distImportPattern] }],
    }
  },
  {
    // Version-identity gate, scoped by `files`/`ignores` rather than by a
    // per-file override that re-declares the rule: flat config REPLACES rule
    // options, so an override listing fewer patterns silently drops the rest.
    // `packages/protocol/src` is exempt because it owns the pinning, and falls
    // back to the block above -- which is why it needs no override of its own.
    files: ['packages/**/*.ts', 'packages/**/*.tsx', 'packages/**/*.mts'],
    ignores: ['packages/protocol/src/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [distImportPattern, ...protocolImportPatterns] }]
    }
  },
  {
    // Static-import half of the v8 gate. Its own rule id, so it does not
    // interact with the `no-restricted-syntax` blocks below.
    files: [...PACKAGE_SOURCE_GLOBS, 'testkit-js/**/*.ts'],
    ignores: [PROTOCOL_SOURCE_DIRS],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@midnightntwrk/midnight-js-protocol/v8(?!/engine(/|$))(/|$)',
              allowTypeImports: true,
              message: `${LEDGER8_RUNTIME_MESSAGE} Type-only imports are allowed.`
            },
            {
              group: [
                '@midnightntwrk/midnight-js-protocol/v8/engine',
                '@midnightntwrk/midnight-js-protocol/v8/engine/*'
              ],
              allowTypeImports: true,
              message: `${ENGINE_RUNTIME_MESSAGE} Type-only imports are allowed.`
            }
          ]
        }
      ]
    }
  },
  // `no-restricted-syntax` carries independent gates with different
  // exemptions: unsafe casts are off in test files, the v8 ban is off in
  // packages/protocol/src/. Flat config replaces a rule's options wholesale,
  // so a file matched by two blocks keeps only the last one's selectors. The
  // five blocks below are therefore mutually exclusive, and each spells out
  // every selector list that applies to its scope. Never express one of these
  // exemptions as `'no-restricted-syntax': 'off'`: that would also drop the
  // other gate, silently, because an absent rule reports nothing.
  {
    // Package sources, the overlap: both gates apply.
    files: PACKAGE_SOURCE_GLOBS,
    ignores: [PACKAGE_TEST_DIRS, PROTOCOL_SOURCE_DIRS, ...PLAIN_THROW_EXEMPT_DIRS],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...unsafeCastSelectors,
        ...plainThrowSelectors,
        ...ledger8DynamicImportSelectors,
        ...engineDynamicImportSelectors,
        ...eraComparisonSelectors
      ]
    }
  },
  {
    // Exempt from the plain-throw gate only: casts, v8 and era comparisons stay gated.
    files: PLAIN_THROW_EXEMPT_DIRS,
    ignores: [PACKAGE_TEST_DIRS],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...unsafeCastSelectors,
        ...ledger8DynamicImportSelectors,
        ...engineDynamicImportSelectors,
        ...eraComparisonSelectors
      ]
    }
  },
  {
    // Protocol sources own the v8 import, but are still held to the casts.
    files: [PROTOCOL_SOURCE_DIRS],
    ignores: [PACKAGE_TEST_DIRS],
    rules: {
      'no-restricted-syntax': ['error', ...unsafeCastSelectors, ...plainThrowSelectors]
    }
  },
  {
    // Package tests may cast — mocking and fixtures legitimately do — but may
    // not reach for v8 directly. Protocol's own tests match neither gate.
    files: PACKAGE_TEST_GLOBS,
    ignores: [PROTOCOL_SOURCE_DIRS],
    rules: {
      'no-restricted-syntax': ['error', ...ledger8DynamicImportSelectors, ...engineDynamicImportSelectors]
    }
  },
  {
    // testkit-js is fixture code: casts allowed, v8 still gated.
    files: ['testkit-js/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...ledger8DynamicImportSelectors, ...engineDynamicImportSelectors]
    }
  },
  {
    // Hard-fork fixture generator scripts: plain Node scripts, not part of any
    // package's build output, run manually to (re)mint the fixtures in
    // ../fixtures/hf. Not covered by the testkit-js/packages *.ts block above
    // (they are .mjs), so `no-undef` needs the Node globals they actually use
    // declared explicitly.
    files: ['testkit-js/testkit-js/src/fixtures/hf/generators/**/*.mjs'],
    languageOptions: {
      globals: {
        Buffer: 'readonly',
        console: 'readonly',
        process: 'readonly'
      }
    }
  },
  {
    // Runs inside real browsers, so `no-undef` needs the web globals it uses.
    files: ['e2e-tests/browser/*.browser-test.mjs'],
    languageOptions: {
      globals: {
        Blob: 'readonly',
        CompressionStream: 'readonly',
        crypto: 'readonly',
        Response: 'readonly',
        TextEncoder: 'readonly'
      }
    }
  },
  prettierConfig
);
