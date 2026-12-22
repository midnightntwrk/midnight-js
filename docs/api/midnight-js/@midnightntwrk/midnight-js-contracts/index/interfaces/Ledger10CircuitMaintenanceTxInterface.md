[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10CircuitMaintenanceTxInterface

# Interface: Ledger10CircuitMaintenanceTxInterface

The ledger 10 twin of [Ledger9CircuitMaintenanceTxInterface](Ledger9CircuitMaintenanceTxInterface.md).

## Methods

### insertVerifierKey()

> **insertVerifierKey**(`newVk`): `Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that adds a new verifier key to the
blockchain for this circuit at this contract's address.

#### Parameters

##### newVk

[`VerifierKey`](../../../midnight-js/types/type-aliases/VerifierKey.md)

The new verifier key to add for this circuit.

#### Returns

`Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>

***

### removeVerifierKey()

> **removeVerifierKey**(): `Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>

Constructs and submits a transaction that removes the current verifier key stored
on the blockchain for this circuit at this contract's address.

#### Returns

`Promise`\<[`Ledger10FinalizedMaintenanceTxData`](Ledger10FinalizedMaintenanceTxData.md)\>
