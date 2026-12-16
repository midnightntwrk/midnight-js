/*
 * This file is part of midnight-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * You may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// The era-pinned entry, NOT the unsuffixed one. `./v9/compact-js` deliberately stays on the
// default entry because `/v9` is a restructure of it rather than a superset, and moving would
// change ~16 existing call sites (see issue #1832). Ledger 10 has no such legacy: its code is new,
// so it takes the entry whose `ContractExecutable` is actually bound to ledger 10. Pointing this
// at the default entry instead silently yields a ledger 9 executable -- `compact-js@6.2.0-rc.0`
// still binds its unsuffixed entry to ledger 9.
export * from '@midnightntwrk/compact-js/v10';
