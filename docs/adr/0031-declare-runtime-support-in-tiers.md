# 0031. Declare runtime support in tiers, by what CI runs

- Status: Accepted
- Date: 2026-12-09
- Related: [ADR 0005](./0005-publish-every-package-as-esm-only.md)

## Context

The framework was described as "isomorphic", but nothing stated which runtimes it
supports and nothing tested any runtime other than the Node.js version in `.nvmrc`.
Every package declares `engines.node >= 22.12`, a version CI never ran.

No package has a `browser` or `node` condition in its `exports`. Portability comes
from two places:

- our own sources import Node built-ins in two packages only, `compact` and
  `node-zk-config-provider`;
- third-party dependencies switch per platform through their own package metadata.

| Package | Platform-sensitive dependency | How it switches |
| --- | --- | --- |
| `protocol` (and every package above it) | `@midnightntwrk/ledger-v8`, `ledger-v9`, `onchain-runtime-v4`, `@midnight-ntwrk/onchain-runtime-v3` | `browser` and `node` export conditions; both load WebAssembly |
| `utils` | `@midnightntwrk/wallet-sdk-address-format` | no switch; it and its `@subsquid/*` dependencies read the Node `Buffer` global, and the latter import Node's `assert` |
| `utils`, `indexer-public-data-provider`, `level-private-state-provider` | `buffer` | plain JavaScript; on Node the name resolves to the built-in |
| `indexer-public-data-provider` | `isomorphic-ws`, `ws` | `browser` field: the global `WebSocket` in a browser, `ws` on Node |
| `indexer-public-data-provider` | `graphql-ws` | one ESM build for every platform; it takes the `WebSocket` we pass in |
| `indexer-public-data-provider` | `@apollo/client` | no Node-only code on the paths we import |
| `indexer-public-data-provider`, `http-client-proof-provider`, `fetch-zk-config-provider` | `cross-fetch` | `browser` field |
| `level-private-state-provider` | `level` | `browser` field: IndexedDB in a browser, LevelDB on Node |

A browser also has to provide WebAssembly, `DecompressionStream` (indexer
subscriptions) and IndexedDB (private state). Web Crypto is preferred for private
state encryption, with a JavaScript fallback.

## Decision

We will state runtime support in three tiers, and a runtime's tier is decided by what
CI runs, never by intent.

1. **Supported and tested.** CI runs the code on it whenever `packages/` or the harness changes.
   - Node.js: the `.nvmrc` version (unit and end-to-end tests) and the `engines.node` minimum (the
     unit tests of `packages/*`).
   - Browser engines: Chromium, Firefox and WebKit, at the builds the locked Playwright
     version ships, bundled by Vite with `vite-plugin-wasm`.
2. **Emulated.** The same tests on mobile device profiles (viewport, user agent, touch)
   of the Chromium and WebKit engines. This is not a mobile browser.
3. **Unverified.** Everything else, including browsers on real mobile devices. We make
   no statement that it works or that it does not.

`e2e-tests/browser/runtime-targets.mjs` names every package under `packages/` as
`browser` or `node`. The harness fails when a package is missing from that list, and
when a Node built-in that no installed package replaces is reachable from any
JavaScript entry of a `browser` package.

We will not add `browser`, `node` or other platform conditions to our `exports`. No
package has two implementations to choose between, so a condition would have nothing
to select.

We will not publish minimum browser versions. The tested engine builds and the
required web APIs are the statement.

## Consequences

- **Positive:** the README claims only what a CI job proves. A Node-only import in a
  browser package fails a build instead of reaching a dApp.
- **Positive:** a runtime moves up a tier by adding a CI job for it, with no change to
  this decision.
- **Negative:** every pull request that touches `packages/` installs three browser
  engines and builds once more on the minimum Node.js.
- **Negative:** the minimum Node.js job runs `vitest` directly. The `test` script of
  `indexer-public-data-provider` starts with `graphql-codegen --check`, a development
  tool that needs a newer Node.js than the packages do.
- **Follow-ups:**
  - `@midnightntwrk/wallet-sdk-address-format` and its `@subsquid/*` dependencies read
    the `Buffer` global, which a browser does not have. Decoding a Bech32m key in a
    browser fails unless the dApp defines `globalThis.Buffer`. A test pins this failure. Tracked in
    [midnight-wallet#1000](https://github.com/midnightntwrk/midnight-wallet/issues/1000).
  - Its `@subsquid/*` dependencies import Node's `assert`. The bundle check allows this
    one import by name.
  - A test on real mobile browsers, to move them out of "unverified".

## Alternatives considered

- **One list of "supported" runtimes written by hand.** Rejected: that is what
  "isomorphic" was, and nothing kept it true.
- **Conditional `exports` per platform.** Rejected: the audit found nothing in our own
  code to switch on.
- **Scanning `dist` for Node built-in imports.** Rejected: it sees our code only. The
  `assert` import found came from a dependency of a dependency, which only a bundler
  reaches.
