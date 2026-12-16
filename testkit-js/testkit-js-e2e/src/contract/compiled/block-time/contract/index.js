import * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';
__compactRuntime.checkRuntimeVersion('0.23.0');

const _descriptor_0 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

const _descriptor_1 = __compactRuntime.CompactTypeBoolean;

const _descriptor_2 = new __compactRuntime.CompactTypeBytes(32);

class _Either_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_2.alignment().concat(_descriptor_2.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_1.fromValue(value_0),
      left: _descriptor_2.fromValue(value_0),
      right: _descriptor_2.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.is_left).concat(_descriptor_2.toValue(value_0.left).concat(_descriptor_2.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_2.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_2.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_2.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_2.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_3 = new _Either_0();

const _descriptor_4 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

class _ContractAddress_0 {
  alignment() {
    return _descriptor_2.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_2.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_2.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_2.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_5 = new _ContractAddress_0();

class _UserAddress_0 {
  alignment() {
    return _descriptor_2.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_2.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_2.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_2.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_6 = new _UserAddress_0();

class _Either_1 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_5.alignment().concat(_descriptor_6.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_1.fromValue(value_0),
      left: _descriptor_5.fromValue(value_0),
      right: _descriptor_6.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.is_left).concat(_descriptor_5.toValue(value_0.left).concat(_descriptor_6.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_5.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_6.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_6.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_7 = new _Either_1();

class _Maybe_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_7.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_1.fromValue(value_0),
      value: _descriptor_7.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.is_some).concat(_descriptor_7.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 66;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_7.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_7.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_8 = new _Maybe_0();

const _descriptor_9 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

const _descriptor_10 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

export class Contract {
  witnesses;
  constructor(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract constructor: expected 1 argument, received ${args_0.length}`);
    }
    const witnesses_0 = args_0[0];
    if (typeof(witnesses_0) !== 'object') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor is not an object');
    }
    this.witnesses = witnesses_0;
    this.circuits = {
      testBlockTimeLt: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`testBlockTimeLt: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const time_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('testBlockTimeLt',
                                     'argument 1 (as invoked from Typescript)',
                                     'block-time.compact line 3 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(time_0) === 'bigint' && time_0 >= 0n && time_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('testBlockTimeLt',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'block-time.compact line 3 char 1',
                                     'Uint<0..18446744073709551616>',
                                     time_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(time_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._testBlockTimeLt_0(context,
                                                       partialProofData,
                                                       time_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      testBlockTimeGte: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`testBlockTimeGte: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const time_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('testBlockTimeGte',
                                     'argument 1 (as invoked from Typescript)',
                                     'block-time.compact line 7 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(time_0) === 'bigint' && time_0 >= 0n && time_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('testBlockTimeGte',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'block-time.compact line 7 char 1',
                                     'Uint<0..18446744073709551616>',
                                     time_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(time_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._testBlockTimeGte_0(context,
                                                        partialProofData,
                                                        time_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      testBlockTimeGt: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`testBlockTimeGt: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const time_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('testBlockTimeGt',
                                     'argument 1 (as invoked from Typescript)',
                                     'block-time.compact line 11 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(time_0) === 'bigint' && time_0 >= 0n && time_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('testBlockTimeGt',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'block-time.compact line 11 char 1',
                                     'Uint<0..18446744073709551616>',
                                     time_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(time_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._testBlockTimeGt_0(context,
                                                       partialProofData,
                                                       time_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      testBlockTimeLte: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`testBlockTimeLte: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const time_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('testBlockTimeLte',
                                     'argument 1 (as invoked from Typescript)',
                                     'block-time.compact line 15 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(time_0) === 'bigint' && time_0 >= 0n && time_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('testBlockTimeLte',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'block-time.compact line 15 char 1',
                                     'Uint<0..18446744073709551616>',
                                     time_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(time_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._testBlockTimeLte_0(context,
                                                        partialProofData,
                                                        time_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = {
      testBlockTimeLt: this.circuits.testBlockTimeLt,
      testBlockTimeGte: this.circuits.testBlockTimeGte,
      testBlockTimeGt: this.circuits.testBlockTimeGt,
      testBlockTimeLte: this.circuits.testBlockTimeLte
    };
    this.provableCircuits = {
      testBlockTimeLt: this.circuits.testBlockTimeLt,
      testBlockTimeGte: this.circuits.testBlockTimeGte,
      testBlockTimeGt: this.circuits.testBlockTimeGt,
      testBlockTimeLte: this.circuits.testBlockTimeLte
    };
  }
  async initialState(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const constructorContext_0 = args_0[0];
    if (typeof(constructorContext_0) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'constructorContext' in argument 1 (as invoked from Typescript) to be an object`);
    }
    if (!('initialZswapLocalState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript)`);
    }
    if (typeof(constructorContext_0.initialZswapLocalState) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript) to be an object`);
    }
    const state_0 = new __compactRuntime.ContractState();
    let stateValue_0 = __compactRuntime.StateValue.newArray();
    state_0.data = new __compactRuntime.ChargedState(stateValue_0);
    state_0.setOperation('testBlockTimeLt', new __compactRuntime.ContractOperation());
    state_0.setOperation('testBlockTimeGte', new __compactRuntime.ContractOperation());
    state_0.setOperation('testBlockTimeGt', new __compactRuntime.ContractOperation());
    state_0.setOperation('testBlockTimeLte', new __compactRuntime.ContractOperation());
    const context = __compactRuntime.createCircuitContext({circuitId: 'constructor', contractAddress: __compactRuntime.dummyContractAddress(), coinPublicKeyOrZswapState: constructorContext_0.initialZswapLocalState.coinPublicKey, contractState: state_0.data, privateState: constructorContext_0.initialPrivateState});
    const partialProofData = {
      input: { value: [], alignment: [] },
      output: undefined,
      publicTranscript: [],
      privateTranscriptOutputs: []
    };
    state_0.data = new __compactRuntime.ChargedState(context.callContext.currentQueryContext.state.state);
    return {
      currentContractState: state_0,
      currentPrivateState: context.callContext.currentPrivateState,
      currentZswapLocalState: context.callContext.currentZswapLocalState
    }
  }
  async _blockTimeLt_0(context, partialProofData, time_0) {
    return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { dup: { n: 2 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_9.toValue(2n),
                                                                                                 alignment: _descriptor_9.alignment() } }] } },
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(time_0),
                                                                                                                             alignment: _descriptor_0.alignment() }).encode() } },
                                                                      'lt',
                                                                      { popeq: { cached: true,
                                                                                 result: undefined } }]).value);
  }
  async _blockTimeGte_0(context, partialProofData, time_0) {
    return !await this._blockTimeLt_0(context, partialProofData, time_0);
  }
  async _blockTimeGt_0(context, partialProofData, time_0) {
    return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(time_0),
                                                                                                                             alignment: _descriptor_0.alignment() }).encode() } },
                                                                      { dup: { n: 3 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_9.toValue(2n),
                                                                                                 alignment: _descriptor_9.alignment() } }] } },
                                                                      'lt',
                                                                      { popeq: { cached: true,
                                                                                 result: undefined } }]).value);
  }
  async _blockTimeLte_0(context, partialProofData, time_0) {
    return !await this._blockTimeGt_0(context, partialProofData, time_0);
  }
  async _testBlockTimeLt_0(context, partialProofData, time_0) {
    return __compactRuntime.assert(await this._blockTimeLt_0(context,
                                                             partialProofData,
                                                             time_0),
                                   'Block time is >= time');
  }
  async _testBlockTimeGte_0(context, partialProofData, time_0) {
    return __compactRuntime.assert(await this._blockTimeGte_0(context,
                                                              partialProofData,
                                                              time_0),
                                   'Block time is < time');
  }
  async _testBlockTimeGt_0(context, partialProofData, time_0) {
    return __compactRuntime.assert(await this._blockTimeGt_0(context,
                                                             partialProofData,
                                                             time_0),
                                   'Block time is <= time');
  }
  async _testBlockTimeLte_0(context, partialProofData, time_0) {
    return __compactRuntime.assert(await this._blockTimeLte_0(context,
                                                              partialProofData,
                                                              time_0),
                                   'Block time is > time');
  }
}
export function ledger(stateOrChargedState) {
  const state = stateOrChargedState instanceof __compactRuntime.StateValue ? stateOrChargedState : stateOrChargedState.state;
  const chargedState = stateOrChargedState instanceof __compactRuntime.StateValue ? new __compactRuntime.ChargedState(stateOrChargedState) : stateOrChargedState;
  const context = {
    callContext: { currentQueryContext: new __compactRuntime.QueryContext(chargedState, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() },
    costModel: __compactRuntime.CostModel.initialCostModel()
  };
  const partialProofData = {
    input: { value: [], alignment: [] },
    output: undefined,
    publicTranscript: [],
    privateTranscriptOutputs: []
  };
  return {
  };
}
const _emptyContext = {
  callContext: { currentQueryContext: new __compactRuntime.QueryContext(new __compactRuntime.ContractState().data, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() }
};
const _dummyContract = new Contract({ });
export const pureCircuits = {};
export const expectedVk = {
  'testBlockTimeGt': '33cf9b33f449aef2d4c2a8ebd0accb289457bbe6307b33cbbfa2f087e6261cbc',
  'testBlockTimeGte': 'a9e246249623268ed4208a43c1d7a8615cac39fa6240e05b3af295a980d062c7',
  'testBlockTimeLt': 'ad61ccde31ac6df30f0fcc40e5e9a09cf2e8a969af204b4edcd52f68bf6f71aa',
  'testBlockTimeLte': '161236d6764d915783a9f7a3a7930151dea2ddef2452c331e5e202b2af442b69',
};

export const circuitSignatures = {
  'testBlockTimeLt': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Tuple', types: []}},
  'testBlockTimeGte': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Tuple', types: []}},
  'testBlockTimeGt': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Tuple', types: []}},
  'testBlockTimeLte': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Tuple', types: []}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
