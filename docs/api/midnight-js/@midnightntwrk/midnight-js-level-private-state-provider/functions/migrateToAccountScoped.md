[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-level-private-state-provider](../README.md) / migrateToAccountScoped

# Function: migrateToAccountScoped()

> **migrateToAccountScoped**(`config`): `Promise`\<[`MigrationResult`](../interfaces/MigrationResult.md)\>

Copies unscoped private state and signing key data into the account-scoped sublevels.

The originals are kept, so a rollback is possible; clear the unscoped sublevels yourself once the
migration is confirmed. Running it again re-copies everything and overwrites changes made in the
scoped location since the last run.

## Parameters

### config

`Partial`\<[`LevelPrivateStateProviderConfig`](../interfaces/LevelPrivateStateProviderConfig.md)\> & `Pick`\<[`LevelPrivateStateProviderConfig`](../interfaces/LevelPrivateStateProviderConfig.md), `"accountId"`\>

## Returns

`Promise`\<[`MigrationResult`](../interfaces/MigrationResult.md)\>
