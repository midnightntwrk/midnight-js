[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / isNewerEra

# Function: isNewerEra()

> **isNewerEra**(`left`, `right`): `boolean`

Whether `left` is a strictly newer ledger era than `right`.

Read off the position in [LEDGER\_ERAS](../variables/LEDGER_ERAS.md), which is declared oldest-first, so an era appended
there needs no change here.

## Parameters

### left

`"v8"` \| `"v9"` \| `"v10"`

### right

`"v8"` \| `"v9"` \| `"v10"`

## Returns

`boolean`
