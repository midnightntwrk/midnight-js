[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js](../../README.md) / [contracts](../README.md) / isContractRecoveryError

# Variable: isContractRecoveryError

> `const` **isContractRecoveryError**: (`error`) => `error is ContractRecoveryError`

Recognises unconfirmed deployments and authority replacements, and failed local writes
after confirmation, across all supported ledgers. Keep the signing key and any private
state for recovery. A `stage` identifies the failed write. Otherwise, check the chain first.

## Parameters

### error

`unknown`

## Returns

`error is ContractRecoveryError`
