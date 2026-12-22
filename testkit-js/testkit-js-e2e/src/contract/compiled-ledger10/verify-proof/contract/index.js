import * as __compactRuntime from '@midnightntwrk/compact-runtime-v2';
__compactRuntime.checkRuntimeVersion('0.23.0');

const _descriptor_0 = __compactRuntime.CompactTypeField;

const _descriptor_1 = __compactRuntime.CompactTypeAccumulator;

const _descriptor_2 = __compactRuntime.CompactTypeOpaqueUint8Array;

const _descriptor_3 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

const _descriptor_4 = __compactRuntime.CompactTypeBoolean;

const _descriptor_5 = new __compactRuntime.CompactTypeBytes(32);

class _Either_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_5.alignment().concat(_descriptor_5.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_4.fromValue(value_0),
      left: _descriptor_5.fromValue(value_0),
      right: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.is_left).concat(_descriptor_5.toValue(value_0.left).concat(_descriptor_5.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_5.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_5.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_6 = new _Either_0();

const _descriptor_7 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

class _ContractAddress_0 {
  alignment() {
    return _descriptor_5.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_5.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_5.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_5.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_8 = new _ContractAddress_0();

class _UserAddress_0 {
  alignment() {
    return _descriptor_5.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_5.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_5.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_5.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_9 = new _UserAddress_0();

class _Either_1 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_8.alignment().concat(_descriptor_9.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_4.fromValue(value_0),
      left: _descriptor_8.fromValue(value_0),
      right: _descriptor_9.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.is_left).concat(_descriptor_8.toValue(value_0.left).concat(_descriptor_9.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_8.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_9.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_8.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_9.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_10 = new _Either_1();

class _Maybe_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_10.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_4.fromValue(value_0),
      value: _descriptor_10.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.is_some).concat(_descriptor_10.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 66;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_10.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_10.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_11 = new _Maybe_0();

const _descriptor_12 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

const _descriptor_13 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

const _vk_0 = '0x0004000000000000000000000000000000000501000a01000000030ac00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000096e4ce87ce6b5bb73091110461888df02d1a3d276b4db71df725fa45ae06a149fed3f56f4a9b181ce7be0632b95e4cb4c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000b5b0ad63f4f9ff10cc0fac620048f8bc6386b85ba5526819a7f02cf1166e1699419c08b30a8e4e80f3d1110d32a32df58cabadbe28418d7bd617bb89dd28cda42cc5c6db12d9cefe81de0fcd24446309d7d9d0b585a6989d7af1bfdb1940f6a78da13b92acd82a2058c0489c8a1f4f5eb4078d742092f973ad0c9b93805d013b88f4d225842c154d13cdb7a64f3fd8d0b4cdc2c049585812630d274730892e160ed0707b9273172339bc80732a8ba9a9cb7c4869d9036725d4fa8c7e93550d5cb9d341d456f47ec242f9615e6f08189a378d130055f2cb9ae302899e90818d3ebb927cb2ca532792efc1d4ed8045fcbcad9976080f3f33c9c41ac7ed41fe24a92d58a95dfd584210e381b5b5f86943ca4a6cfd7c7bbe5c1be1f1ceb8493c9e7480986f7215a9b5e4bc69608acaeb755cc0ed4dd7bd88976da07e9c47756f1c9b90ef494c5cc3031ac6c9b5570fe5c45db631f35154ac723272206afbd98caf4b7efbbad741538d0199d6e37af62041bbb916ff14c14acc99fab19c20bb31160a';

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
    if (typeof(witnesses_0.innerProof) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named innerProof');
    }
    this.witnesses = witnesses_0;
    this.circuits = {
      verify: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`verify: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const value_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('verify',
                                     'argument 1 (as invoked from Typescript)',
                                     'verify-proof.compact line 11 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(value_0) === 'bigint' && value_0 >= 0 && value_0 <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('verify',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'verify-proof.compact line 11 char 1',
                                     'Field',
                                     value_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(value_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: [],
          innerProofs: []
        };
        const result_0 = await this._verify_0(context, partialProofData, value_0);
        partialProofData.output = { value: _descriptor_0.toValue(result_0), alignment: _descriptor_0.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = { verify: this.circuits.verify };
    this.provableCircuits = { verify: this.circuits.verify };
  }
  async initialState(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const constructorContext_0 = args_0[0];
    if (typeof(constructorContext_0) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'constructorContext' in argument 1 (as invoked from Typescript) to be an object`);
    }
    if (!('initialPrivateState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialPrivateState' in argument 1 (as invoked from Typescript)`);
    }
    if (!('initialZswapLocalState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript)`);
    }
    if (typeof(constructorContext_0.initialZswapLocalState) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript) to be an object`);
    }
    const state_0 = new __compactRuntime.ContractState();
    let stateValue_0 = __compactRuntime.StateValue.newArray();
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    state_0.data = new __compactRuntime.ChargedState(stateValue_0);
    state_0.setOperation('verify', new __compactRuntime.ContractOperation());
    const context = __compactRuntime.createCircuitContext({circuitId: 'constructor', contractAddress: __compactRuntime.dummyContractAddress(), coinPublicKeyOrZswapState: constructorContext_0.initialZswapLocalState.coinPublicKey, contractState: state_0.data, privateState: constructorContext_0.initialPrivateState});
    const partialProofData = {
      input: { value: [], alignment: [] },
      output: undefined,
      publicTranscript: [],
      privateTranscriptOutputs: [],
      innerProofs: []
    };
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_12.toValue(0n),
                                                                                              alignment: _descriptor_12.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    state_0.data = new __compactRuntime.ChargedState(context.callContext.currentQueryContext.state.state);
    return {
      currentContractState: state_0,
      currentPrivateState: context.callContext.currentPrivateState,
      currentZswapLocalState: context.callContext.currentZswapLocalState
    }
  }
  _verifyAccumulator_0(acc_0) {
    const result_0 = __compactRuntime.verifyAccumulator(acc_0);
    return result_0;
  }
  _innerProof_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.innerProof(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0 instanceof Uint8Array)) {
      __compactRuntime.typeError('innerProof',
                                 'return value',
                                 'verify-proof.compact line 7 char 1',
                                 'Opaque<"Uint8Array">',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_2.toValue(result_0),
      alignment: _descriptor_2.alignment()
    });
    return result_0;
  }
  async _verify_0(context, partialProofData, value_0) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_12.toValue(0n),
                                                                                              alignment: _descriptor_12.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(value_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    this._verifyAccumulator_0(await __compactRuntime.prepareVerification(partialProofData,
                                                                         _vk_0,
                                                                         [_descriptor_0.toValue(_descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                                                                          partialProofData,
                                                                                                                                                          [
                                                                                                                                                           { dup: { n: 0 } },
                                                                                                                                                           { idx: { cached: false,
                                                                                                                                                                    pushPath: false,
                                                                                                                                                                    path: [
                                                                                                                                                                           { tag: 'value',
                                                                                                                                                                             value: { value: _descriptor_12.toValue(0n),
                                                                                                                                                                                      alignment: _descriptor_12.alignment() } }] } },
                                                                                                                                                           { popeq: { cached: false,
                                                                                                                                                                      result: undefined } }]).value))],
                                                                         this._innerProof_0(context,
                                                                                            partialProofData)));
    return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { dup: { n: 0 } },
                                                                      { idx: { cached: false,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_12.toValue(0n),
                                                                                                 alignment: _descriptor_12.alignment() } }] } },
                                                                      { popeq: { cached: false,
                                                                                 result: undefined } }]).value);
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
    privateTranscriptOutputs: [],
    innerProofs: []
  };
  return {
    get attestedValue() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_12.toValue(0n),
                                                                                                   alignment: _descriptor_12.alignment() } }] } },
                                                                        { popeq: { cached: false,
                                                                                   result: undefined } }]).value);
    }
  };
}
const _emptyContext = {
  callContext: { currentQueryContext: new __compactRuntime.QueryContext(new __compactRuntime.ContractState().data, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() }
};
const _dummyContract = new Contract({ innerProof: (...args) => undefined });
export const pureCircuits = {};
export const expectedVk = {
  'verify': '4e114430f012d2cc62c6265b66716aee835ba64ca61475f87ca56c3037448f85',
};

export const circuitSignatures = {
  'verify': {pure: false, provable: true, argumentTypes: [{tag: 'Field'}], resultType: {tag: 'Field'}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
