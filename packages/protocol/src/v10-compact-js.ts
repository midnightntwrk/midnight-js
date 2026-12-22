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

// The era-pinned entry, not the unsuffixed one, whose `ContractExecutable` follows compact-js's
// current era: ledger 9 in `compact-js@6.2.0-rc.0`. `./v9/compact-js` keeps the flat names of the
// unsuffixed entry for its existing call sites; ledger 10 has none. See issue #1832.
export * from '@midnightntwrk/compact-js/v10';
