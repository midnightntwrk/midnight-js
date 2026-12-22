[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8FoundDeployTxData

# Interface: Ledger8FoundDeployTxData\<C\>

The deploy data of a ledger 8 contract found on chain: the same
`{ era, public, private }` structure `Ledger9FoundDeployTxData`
has, so a caller reads `deployTxData.public.txId` and
`deployTxData.private.signingKey` identically in both eras.

## Remarks

**Privacy-sensitive.** `private` carries signing-key material and
private state. Read only `public` when logging or transmitting.

## Extended by

- [`Ledger8FinalizedDeployTxData`](Ledger8FinalizedDeployTxData.md)

## Type Parameters

### C

`C` *extends* [`Ledger8Contract`](Ledger8Contract.md)

## Properties

### era

> `readonly` **era**: `"v8"`

The pipeline this handle runs on: always ledger 8 here. The era
that recorded the deploy transaction is `public.era`.

***

### private

> `readonly` **private**: `object`

What this device holds for the contract.

#### initialPrivateState

> `readonly` **initialPrivateState**: [`Ledger8PrivateState`](../type-aliases/Ledger8PrivateState.md)\<`C`\> \| `undefined`

The private state the attach seeded, or the one already stored under the
id it named; `undefined` when it named none.

##### Remarks

**Privacy-sensitive.**

#### signingKey

> `readonly` **signingKey**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger) \| `undefined`

The key this framework holds for the contract's maintenance authority, or
`undefined` when it holds none it can use.

`undefined` covers three cases: nothing is stored for this address; an entry this framework
did not write (the other signature kind, or not a ledger 8 key's shape); or an entry that could
not be read. The attach does not fail; only the DEBUG dispatch breadcrumb tells the cases apart.
Remedy: pass the ledger 8 key on [Ledger8FindDeployedContractOptions.signingKey](Ledger8FindDeployedContractOptions.md#signingkey) (it
replaces the entry), or first remove the entry with `privateStateProvider.removeSigningKey(address)`.

##### Remarks

**Privacy-sensitive.** Signing-key material.

##### See

[KeepStatePipeline](../../documents/KeepStatePipeline.md)

#### Remarks

**Privacy-sensitive.** Signing-key material and private state.

***

### public

> `readonly` **public**: [`FinalizedTxRead`](../../../midnight-js/types/type-aliases/FinalizedTxRead.md) & `object`

The record of the transaction that DEPLOYED the contract, and the address
it created. Version-tagged because a ledger 8 contract was deployed in
whichever era was current at the time — narrow it with
`switch (deployTxData.public.era)`.

#### Type Declaration

##### contractAddress

> `readonly` **contractAddress**: `string`

##### initialContractState

> `readonly` **initialContractState**: [`SerializedContractState`](../../../midnight-js/types/classes/SerializedContractState.md)

The deploy-time state of the contract, as `queryDeployContractState` serves it. Its `era`
names the ledger that wrote these bytes. Decode it with your own runtime of that era.
