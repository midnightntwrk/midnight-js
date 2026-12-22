[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / ContractTypeError

# Class: ContractTypeError

The error that is thrown when there is a contract type mismatch between a given contract type,
and the initial state that is deployed at a given contract address.

## Remarks

This error is typically thrown during calls to [findDeployedContract](../functions/findDeployedContract.md) where the supplied contract
address represents a different type of contract to the contract type given.

The three conditions are reported separately because they call for different responses: a
mismatched key means the local artifacts are wrong, while a keyless slot means the deployed state
itself is incomplete and rebuilding locally cannot help.

## Extends

- [`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md)

## Constructors

### Constructor

> **new ContractTypeError**(`contractState`, `mismatch`, `contractAddress?`): `ContractTypeError`

Initializes a new ContractTypeError.

#### Parameters

##### contractState

[`SerializedContractState`](../../../midnight-js/types/classes/SerializedContractState.md)

The deployed contract state that was checked, as bytes, of either era.
  Decode it with your own runtime of `error.contractState.era` to inspect it, for example
  `error.contractState.deserialize({ v9: ContractState })`.

##### mismatch

[`ContractTypeMismatch`](../interfaces/ContractTypeMismatch.md)

The circuits that failed to match, grouped by the condition that applied.

##### contractAddress?

`string`

The address the state was read from, when known.

#### Returns

`ContractTypeError`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`constructor`](../../../midnight-js/index/classes/MidnightJsError.md#constructor)

## Properties

### category

> `readonly` **category**: [`MidnightJsErrorCategory`](../../../midnight-js/index/type-aliases/MidnightJsErrorCategory.md)

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`category`](../../../midnight-js/index/classes/MidnightJsError.md#category)

***

### circuitIds

> `readonly` **circuitIds**: `string`[]

Every circuit that failed to match, whatever the reason, grouped by condition: missing first,
then keyless, then mismatched.

***

### code

> `readonly` **code**: `"MIDNIGHT_JS_C_CONTRACT_TYPE_MISMATCH"` = `CONTRACTS_ERROR_CODES.CONTRACT_TYPE_MISMATCH`

#### Overrides

[`MidnightJsError`](../../../midnight-js/index/classes/MidnightJsError.md).[`code`](../../../midnight-js/index/classes/MidnightJsError.md#code)

***

### contractAddress?

> `readonly` `optional` **contractAddress?**: `string`

The address the state was read from, when known.

***

### contractState

> `readonly` **contractState**: [`SerializedContractState`](../../../midnight-js/types/classes/SerializedContractState.md)

The deployed contract state that was checked, as bytes, of either era.
  Decode it with your own runtime of `error.contractState.era` to inspect it, for example
  `error.contractState.deserialize({ v9: ContractState })`.

***

### keylessCircuitIds

> `readonly` **keylessCircuitIds**: `string`[]

The circuits whose deployed operation carries no verifier key.

***

### mismatchedCircuitIds

> `readonly` **mismatchedCircuitIds**: `string`[]

The circuits whose deployed verifier key differs from the local one.

***

### missingCircuitIds

> `readonly` **missingCircuitIds**: `string`[]

The circuits that the deployed state registers no operation for.
