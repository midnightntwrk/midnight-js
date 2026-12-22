[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-contracts](../../README.md) / [index](../README.md) / Ledger8Witness

# Type Alias: Ledger8Witness\<PS\>

> **Ledger8Witness**\<`PS`\> = (...`args`) => readonly \[`PS`, `unknown`\]

A ledger 8 witness implementation, which returns the next private state
paired with the value the circuit reads.

`PS` is threaded through the FIRST tuple member so a witness declared over the wrong private
state is refused. It sits in a result position, where `PS` is covariant, so every concrete
contract still satisfies the era top type.

## Type Parameters

### PS

`PS` = `unknown`

## Parameters

### args

...`never`[]

## Returns

readonly \[`PS`, `unknown`\]
