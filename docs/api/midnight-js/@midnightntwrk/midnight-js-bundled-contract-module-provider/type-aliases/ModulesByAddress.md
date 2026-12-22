[**Midnight.js API Reference v7.0.0-rc.1**](../../../README.md)

***

[Midnight.js API Reference](../../../packages.md) / [@midnightntwrk/midnight-js-bundled-contract-module-provider](../README.md) / ModulesByAddress

# Type Alias: ModulesByAddress\<M\>

> **ModulesByAddress**\<`M`\> = `ReadonlyMap`\<`string`, `M`\>

Which module implements the contract deployed at each address. A deployment puts no code on
chain, so this table is the only place the association exists, and only the application has it.

Each entry is a thunk over a literal `import()` specifier, so a bundler sees every edge, splits
the chunk, and fetches an implementation only if a call actually reaches it. The application
writes the table; nothing here executes an entry.

## Type Parameters

### M

`M` *extends* `ModuleThunk` \| `ModuleThunk10` = `ModuleThunk`
