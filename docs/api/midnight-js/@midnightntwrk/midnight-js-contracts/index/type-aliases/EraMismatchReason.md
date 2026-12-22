[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / EraMismatchReason

# Type Alias: EraMismatchReason

> **EraMismatchReason** = `"unwrapped-ledger9-contract"` \| `"unrecognised-contract-shape"` \| `"ledger9-artifact-on-ledger8-network"` \| `"ledger10-artifact-on-ledger8-network"` \| `"ledger10-artifact-on-ledger9-network"` \| `"ledger9-transaction-on-ledger8-network"` \| `"ledger8-transaction-on-ledger9-network"` \| `"transaction-era-mismatch"` \| `"artifact-era-undeclared"` \| `"provider-cannot-declare-era"` \| `"unknown-artifact-runtime-version"` \| `"incompatible-callee-module"` \| `"ledger8-artifacts-in-ledger9-container"` \| `"ledger8-deploy-on-ledger9-network"` \| `"ledger8-maintenance-on-ledger9-network"` \| `"ledger8-deploy-on-ledger10-network"` \| `"ledger9-deploy-on-ledger10-network"` \| `"ledger8-maintenance-on-ledger10-network"` \| `"ledger9-maintenance-on-ledger10-network"` \| `"ledger8-artifact-on-ledger9-contract"` \| `"ledger8-artifact-on-ledger10-contract"` \| `"ledger8-contract-state-unsupported"` \| `"newer-contract-state-unsupported"` \| `"older-contract-state-unsupported"` \| `"scope-era-mismatch"` \| `"ledger10-scopes-unsupported"` \| `"ledger8-call-in-scope"` \| `"contract-era-unsupported"` \| `"unrecognised-result-era"`

Why an object was refused as belonging to the wrong era, or to neither.

One class over every reason (see [ErrorTaxonomy](../../documents/ErrorTaxonomy.md)): a caller catches one condition and reads
the reason to learn which mistake it made.
