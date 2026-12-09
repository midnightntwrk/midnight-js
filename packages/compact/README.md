# Compact

Compact compiler manager for Midnight smart contracts. Fetches, manages, and runs the `compactc` compiler.

## Installation

```bash
yarn add -D @midnightntwrk/midnight-js-compact
```

## Quick Start

```bash
# Fetch the compiler (version from COMPACTC_VERSION env var)
yarn fetch-compactc

# Compile a contract
yarn run-compactc ./contract.compact ./output
```

## CLI Commands

### fetch-compactc

Downloads and manages Compact compiler versions.

| Flag                  | Description                           |
| --------------------- | ------------------------------------- |
| `--version=<version>` | Specify version to download           |
| `--force`             | Force re-download existing version    |
| `--list-versions`     | List all installed versions           |
| `--cleanup=<count>`   | Keep only the latest N versions       |
| `--help`              | Show help                             |

```bash
# Download specific version
yarn fetch-compactc --version=0.37.0

# List installed versions
yarn fetch-compactc --list-versions

# Cleanup old versions, keep latest 3
yarn fetch-compactc --cleanup=3
```

### run-compactc

Executes the Compact compiler.

```bash
yarn run-compactc <input-file> <output-dir> [options]
```

## Configuration

### Environment Variables

| Variable               | Description                                                                                                                                 | Default                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `COMPACTC_VERSION`     | Version to fetch (when `--version` is not given) and to run. When unset, `run-compactc` uses the latest installed version; Docker needs it. | -                                 |
| `COMPACT_HOME`         | Custom Compact installation path (skips managed versions)                                                                                   | -                                 |
| `COMPACT_REPO`         | GitHub repository for downloading the compiler                                                                                              | `midnightntwrk/compact`           |
| `COMPACT_TAG_PREFIX`   | Release tag prefix prepended to the version                                                                                                 | `compactc-v`                      |
| `COMPACT_ASSET_PREFIX` | Release asset name prefix prepended to the version                                                                                          | `compactc_v`                      |
| `GITHUB_TOKEN`         | Optional token sent with GitHub API and download requests                                                                                   | -                                 |
| `COMPACT_DOCKER_IMAGE` | Docker image that `fetch-compactc` pulls on unsupported platforms. `run-compactc` always runs `ghcr.io/midnight-ntwrk/compactc`.            | `ghcr.io/midnight-ntwrk/compactc` |

### Platform Support

| Platform        | Architecture    | Method   |
| --------------- | --------------- | -------- |
| macOS           | arm64, x64      | Binary   |
| Linux           | arm64, x64      | Binary   |
| Other           | -               | Docker   |

On Linux with any other architecture, `fetch-compactc` fails. It does not fall back to Docker.

## Version Management

The package manages multiple compiler versions in `managed/` directory:

```
managed/
├── 0.36.0/
│   └── compactc
└── 0.37.0/
    └── compactc
```

When `COMPACT_HOME` is not set and no specific version is requested, the latest installed version is used.

## Resources

- [Midnight Network](https://midnight.network)
- [Developer Hub](https://midnight.network/developer-hub)

## Terms & License

By using this package, you agree to [Midnight's Terms and Conditions](https://midnight.network/static/terms.pdf) and [Privacy Policy](https://midnight.network/static/privacy-policy.pdf).

Licensed under [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0).
