[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8CircuitContext

# Interface: Ledger8CircuitContext\<PS\>

The context a ledger 8 circuit receives as its first argument, as a
caller READS it.

The members must be exactly the ledger 8 runtime's REQUIRED ones: naming an optional member
(such as `gasLimit`) without `?` collapses [Ledger8CircuitParameters](../type-aliases/Ledger8CircuitParameters.md) to `never[]`. The
era-internal members are `unknown` live values of the previous runtime. The parameter-position
type is Ledger8CircuitContextArgument.

## See

[OverloadTyping](../../documents/OverloadTyping.md)

## Type Parameters

### PS

`PS` = `unknown`

## Properties

### costModel

> `readonly` **costModel**: `unknown`

***

### currentPrivateState

> `readonly` **currentPrivateState**: `PS`

***

### currentQueryContext

> `readonly` **currentQueryContext**: `unknown`

***

### currentZswapLocalState

> `readonly` **currentZswapLocalState**: `unknown`
