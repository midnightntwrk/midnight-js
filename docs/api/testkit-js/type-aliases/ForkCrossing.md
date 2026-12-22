[**@midnightntwrk/testkit-js v7.0.0-rc.1**](../README.md)

***

> **ForkCrossing** = `"v8-to-v9"` \| `"v9-to-v10"`

Which ledger boundary a stack enacts.

Two lanes, not one parameterised stack: the indexer was renamed and moved from PostgreSQL to
SQLite between the releases that serve the two crossings, so the compose SERVICE definitions
differ, not just the tags. See `testkit-js/compose-fork-v10.yml`.
