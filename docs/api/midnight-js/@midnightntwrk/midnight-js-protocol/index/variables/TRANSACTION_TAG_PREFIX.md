[**Midnight.js API Reference v7.0.0-rc.1**](../../../../README.md)

***

[Midnight.js API Reference](../../../../packages.md) / [@midnightntwrk/midnight-js-protocol](../../README.md) / [index](../README.md) / TRANSACTION\_TAG\_PREFIX

# Variable: TRANSACTION\_TAG\_PREFIX

> `const` **TRANSACTION\_TAG\_PREFIX**: `"midnight:transaction["` = `'midnight:transaction['`

The opening of the tag every serialized ledger transaction carries, on both
eras.

Stops before the bracketed `[vN]`: that is the object's schema version,
never a ledger era (ledger 8's transactions are tagged `transaction[v9]`).

## See

ADR 0022
