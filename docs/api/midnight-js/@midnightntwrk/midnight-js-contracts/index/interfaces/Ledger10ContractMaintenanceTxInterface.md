[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10ContractMaintenanceTxInterface

# Interface: Ledger10ContractMaintenanceTxInterface

The ledger 10 twin of [Ledger9ContractMaintenanceTxInterface](Ledger9ContractMaintenanceTxInterface.md).

## Methods

### replaceAuthority()

> **replaceAuthority**(`newAuthority`): `Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that replaces the maintenance
authority stored on the blockchain for this contract.

#### Parameters

##### newAuthority

[`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The new contract maintenance authority for this contract.

#### Returns

`Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>
