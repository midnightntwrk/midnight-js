[**Midnight.js API Reference v6.0.0**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / loadLedgerEra

# Function: loadLedgerEra()

> **loadLedgerEra**(`version`): `Promise`\<[`LedgerEraFacade`](../interfaces/LedgerEraFacade.md)\>

Resolves one ledger era to a [LedgerEraFacade](../interfaces/LedgerEraFacade.md) bound to it. Pass the
era resolved from a record (`versionOfRecord`) or the network head
(`latestNetworkLedgerVersion`).
Memoised per era; a failed v8 acquisition is not memoised.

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

## See

 - [EraBoundary](../../documents/EraBoundary.md)
 - [SharedTableDiscipline](../../documents/SharedTableDiscipline.md)
