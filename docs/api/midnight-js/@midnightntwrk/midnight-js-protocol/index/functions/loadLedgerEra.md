[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / loadLedgerEra

# Function: loadLedgerEra()

> **loadLedgerEra**(`version`): `Promise`\<[`LedgerEraFacade`](../interfaces/LedgerEraFacade.md)\>

Resolves one ledger era to a [LedgerEraFacade](../interfaces/LedgerEraFacade.md) bound to it. Pass the
era resolved from a record (`versionOfRecord`) or the network head
(`latestNetworkLedgerVersion`).
Memoised per era; a failed acquisition of a RETAINED era (v8, v9) is not memoised.

## Parameters

### version

`"v8"` \| `"v9"` \| `"v10"`

The era to resolve.

## Returns

`Promise`\<[`LedgerEraFacade`](../interfaces/LedgerEraFacade.md)\>

The frozen facade, the same object on every call for that era.

## Throws

UnknownLedgerEraError (as a rejection) if `version` is not in `LEDGER_ERAS`.

## Throws

Ledger8RuntimeMissingError (as a rejection) if ledger 8 cannot be acquired.

## Throws

Ledger9RuntimeMissingError (as a rejection) if ledger 9 cannot be acquired.

## See

 - [EraBoundary](../../documents/EraBoundary.md)
 - [SharedTableDiscipline](../../documents/SharedTableDiscipline.md)
