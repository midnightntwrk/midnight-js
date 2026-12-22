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

// Not the unsuffixed entry: its `ContractExecutable` follows compact-js's current era. The pinned
// entry nests `Contract` and `ContractKeyLocation`, so their flat names come from the modules
// themselves, which bind no era. See issue #1832.
export * from '@midnightntwrk/compact-js/effect/Contract';
export * from '@midnightntwrk/compact-js/effect/ContractKeyLocation';
export { CompiledContract, ContractEventStore, ContractExecutable, ContractLog } from '@midnightntwrk/compact-js/v9';
