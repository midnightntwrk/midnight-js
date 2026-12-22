[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger10FindDeployedContractOptionsExistingPrivateState

# Interface: Ledger10FindDeployedContractOptionsExistingPrivateState\<C\>

[findDeployedContract](../functions/findDeployedContract.md) configuration that names the private state ID of a
private state that is already stored. The stored private state is reused, not
overwritten.

## Extends

- [`Ledger10FindDeployedContractOptionsBase`](Ledger10FindDeployedContractOptionsBase.md)\<`C`\>

## Extended by

- [`Ledger10FindDeployedContractOptionsStorePrivateState`](Ledger10FindDeployedContractOptionsStorePrivateState.md)

## Type Parameters

### C

`C` *extends* [`Contract.Any`](https://github.com/midnightntwrk/compact-js)

## Properties

### circuitIds?

> `readonly` `optional` **circuitIds?**: readonly [`ProvableCircuitId`](https://github.com/midnightntwrk/compact-js)\<`C`\>[]

The circuits to check and to call. Use it for a contract that has only some of its circuits on
chain, for example one that receives more verifier keys later through maintenance updates.

When given, only these circuits must be on chain with the local verifier key, and a call through
`callTx` to any other circuit is refused before a proof is made. The check runs once, when the
contract is found: after a verifier key is inserted, replaced or removed, find the contract again.
Maintenance through `circuitMaintenanceTx` stays available for every circuit.

When omitted, every circuit the compiled contract declares is checked.

#### Throws

InvalidArgumentError when the list is empty or names a circuit the compiled contract does
                             not declare.

#### Inherited from

[`Ledger10FindDeployedContractOptionsBase`](Ledger10FindDeployedContractOptionsBase.md).[`circuitIds`](Ledger10FindDeployedContractOptionsBase.md#circuitids)

***

### compiledContract

> `readonly` **compiledContract**: [`CompiledContract`](https://github.com/midnightntwrk/compact-js)\<`C`, `any`\>

The compiled contract to use to execute circuits.

#### Inherited from

[`Ledger10FindDeployedContractOptionsBase`](Ledger10FindDeployedContractOptionsBase.md).[`compiledContract`](Ledger10FindDeployedContractOptionsBase.md#compiledcontract)

***

### contractAddress

> `readonly` **contractAddress**: `string`

The address of a previously deployed contract.

#### Inherited from

[`Ledger10FindDeployedContractOptionsBase`](Ledger10FindDeployedContractOptionsBase.md).[`contractAddress`](Ledger10FindDeployedContractOptionsBase.md#contractaddress)

***

### privateStateId

> `readonly` **privateStateId**: `string`

An identifier for the private state of the contract being found.

***

### signingKey?

> `readonly` `optional` **signingKey?**: [`SigningKey`](https://github.com/midnightntwrk/midnight-ledger)

The signing key to use to perform contract maintenance updates. If defined, the given signing
key is stored for this contract address. This is useful when someone has already added the given signing
key to the contract maintenance authority. If undefined, and there is an existing signing key for the
contract address locally, the existing signing key is kept. This is useful when the contract was
deployed locally. If undefined, and there is not an existing signing key for the contract address
locally, a fresh signing key is generated and stored for the contract address locally. This is
useful when you want to give a signing key to someone else to add you as a maintenance authority.

#### Inherited from

[`Ledger10FindDeployedContractOptionsBase`](Ledger10FindDeployedContractOptionsBase.md).[`signingKey`](Ledger10FindDeployedContractOptionsBase.md#signingkey)
