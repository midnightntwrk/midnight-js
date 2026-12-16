import * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';
__compactRuntime.checkRuntimeVersion('0.23.0');

const _descriptor_0 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

const _descriptor_1 = __compactRuntime.CompactTypeBoolean;

const _descriptor_2 = new __compactRuntime.CompactTypeBytes(32);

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

const _descriptor_3 = new _ContractAddress_0();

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

const _descriptor_4 = new _UserAddress_0();

class _Either_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_3.alignment().concat(_descriptor_4.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_1.fromValue(value_0),
      left: _descriptor_3.fromValue(value_0),
      right: _descriptor_4.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.is_left).concat(_descriptor_3.toValue(value_0.left).concat(_descriptor_4.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_3.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_4.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_3.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_4.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_5 = new _Either_0();

const _descriptor_6 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

const _descriptor_7 = new __compactRuntime.CompactTypeVector(2, _descriptor_2);

class _Either_1 {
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

const _descriptor_8 = new _Either_1();

class _Maybe_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_5.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_1.fromValue(value_0),
      value: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.is_some).concat(_descriptor_5.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 66;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_5.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_9 = new _Maybe_0();

const _descriptor_10 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

const _descriptor_11 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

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
      mintUnshieldedToSelfTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`mintUnshieldedToSelfTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const domainSep_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('mintUnshieldedToSelfTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 3 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(domainSep_0.buffer instanceof ArrayBuffer && domainSep_0.BYTES_PER_ELEMENT === 1 && domainSep_0.length === 32)) {
          __compactRuntime.typeError('mintUnshieldedToSelfTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 3 char 1',
                                     'Bytes<32>',
                                     domainSep_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('mintUnshieldedToSelfTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 3 char 1',
                                     'Uint<0..18446744073709551616>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(domainSep_0).concat(_descriptor_0.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_0.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._mintUnshieldedToSelfTest_0(context,
                                                                partialProofData,
                                                                domainSep_0,
                                                                amount_0);
        partialProofData.output = { value: _descriptor_2.toValue(result_0), alignment: _descriptor_2.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      mintUnshieldedToContractTest: async (...args_1) => {
        if (args_1.length !== 4) {
          throw new __compactRuntime.CompactError(`mintUnshieldedToContractTest: expected 4 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const domainSep_0 = args_1[1];
        const address_0 = args_1[2];
        const amount_0 = args_1[3];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('mintUnshieldedToContractTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 8 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(domainSep_0.buffer instanceof ArrayBuffer && domainSep_0.BYTES_PER_ELEMENT === 1 && domainSep_0.length === 32)) {
          __compactRuntime.typeError('mintUnshieldedToContractTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 8 char 1',
                                     'Bytes<32>',
                                     domainSep_0)
        }
        if (!(typeof(address_0) === 'object' && address_0.bytes.buffer instanceof ArrayBuffer && address_0.bytes.BYTES_PER_ELEMENT === 1 && address_0.bytes.length === 32)) {
          __compactRuntime.typeError('mintUnshieldedToContractTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 8 char 1',
                                     'struct ContractAddress<bytes: Bytes<32>>',
                                     address_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('mintUnshieldedToContractTest',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'unshielded.compact line 8 char 1',
                                     'Uint<0..18446744073709551616>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(domainSep_0).concat(_descriptor_3.toValue(address_0).concat(_descriptor_0.toValue(amount_0))),
            alignment: _descriptor_2.alignment().concat(_descriptor_3.alignment().concat(_descriptor_0.alignment()))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._mintUnshieldedToContractTest_0(context,
                                                                    partialProofData,
                                                                    domainSep_0,
                                                                    address_0,
                                                                    amount_0);
        partialProofData.output = { value: _descriptor_2.toValue(result_0), alignment: _descriptor_2.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      mintUnshieldedToUserTest: async (...args_1) => {
        if (args_1.length !== 4) {
          throw new __compactRuntime.CompactError(`mintUnshieldedToUserTest: expected 4 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const domainSep_0 = args_1[1];
        const address_0 = args_1[2];
        const amount_0 = args_1[3];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('mintUnshieldedToUserTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 16 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(domainSep_0.buffer instanceof ArrayBuffer && domainSep_0.BYTES_PER_ELEMENT === 1 && domainSep_0.length === 32)) {
          __compactRuntime.typeError('mintUnshieldedToUserTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 16 char 1',
                                     'Bytes<32>',
                                     domainSep_0)
        }
        if (!(typeof(address_0) === 'object' && address_0.bytes.buffer instanceof ArrayBuffer && address_0.bytes.BYTES_PER_ELEMENT === 1 && address_0.bytes.length === 32)) {
          __compactRuntime.typeError('mintUnshieldedToUserTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 16 char 1',
                                     'struct UserAddress<bytes: Bytes<32>>',
                                     address_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('mintUnshieldedToUserTest',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'unshielded.compact line 16 char 1',
                                     'Uint<0..18446744073709551616>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(domainSep_0).concat(_descriptor_4.toValue(address_0).concat(_descriptor_0.toValue(amount_0))),
            alignment: _descriptor_2.alignment().concat(_descriptor_4.alignment().concat(_descriptor_0.alignment()))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._mintUnshieldedToUserTest_0(context,
                                                                partialProofData,
                                                                domainSep_0,
                                                                address_0,
                                                                amount_0);
        partialProofData.output = { value: _descriptor_2.toValue(result_0), alignment: _descriptor_2.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      sendUnshieldedToSelfTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`sendUnshieldedToSelfTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('sendUnshieldedToSelfTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 20 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('sendUnshieldedToSelfTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 20 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('sendUnshieldedToSelfTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 20 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._sendUnshieldedToSelfTest_0(context,
                                                                partialProofData,
                                                                color_0,
                                                                amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      sendUnshieldedToContractTest: async (...args_1) => {
        if (args_1.length !== 4) {
          throw new __compactRuntime.CompactError(`sendUnshieldedToContractTest: expected 4 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        const address_0 = args_1[3];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('sendUnshieldedToContractTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 24 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('sendUnshieldedToContractTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 24 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('sendUnshieldedToContractTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 24 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        if (!(typeof(address_0) === 'object' && address_0.bytes.buffer instanceof ArrayBuffer && address_0.bytes.BYTES_PER_ELEMENT === 1 && address_0.bytes.length === 32)) {
          __compactRuntime.typeError('sendUnshieldedToContractTest',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'unshielded.compact line 24 char 1',
                                     'struct ContractAddress<bytes: Bytes<32>>',
                                     address_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0).concat(_descriptor_3.toValue(address_0))),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment().concat(_descriptor_3.alignment()))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._sendUnshieldedToContractTest_0(context,
                                                                    partialProofData,
                                                                    color_0,
                                                                    amount_0,
                                                                    address_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      sendUnshieldedToUserTest: async (...args_1) => {
        if (args_1.length !== 4) {
          throw new __compactRuntime.CompactError(`sendUnshieldedToUserTest: expected 4 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        const address_0 = args_1[3];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('sendUnshieldedToUserTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 28 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('sendUnshieldedToUserTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 28 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('sendUnshieldedToUserTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 28 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        if (!(typeof(address_0) === 'object' && address_0.bytes.buffer instanceof ArrayBuffer && address_0.bytes.BYTES_PER_ELEMENT === 1 && address_0.bytes.length === 32)) {
          __compactRuntime.typeError('sendUnshieldedToUserTest',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'unshielded.compact line 28 char 1',
                                     'struct UserAddress<bytes: Bytes<32>>',
                                     address_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0).concat(_descriptor_4.toValue(address_0))),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment().concat(_descriptor_4.alignment()))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._sendUnshieldedToUserTest_0(context,
                                                                partialProofData,
                                                                color_0,
                                                                amount_0,
                                                                address_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      receiveUnshieldedTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`receiveUnshieldedTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('receiveUnshieldedTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 32 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('receiveUnshieldedTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 32 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('receiveUnshieldedTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 32 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._receiveUnshieldedTest_0(context,
                                                             partialProofData,
                                                             color_0,
                                                             amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      getUnshieldedBalanceTest: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`getUnshieldedBalanceTest: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('getUnshieldedBalanceTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 36 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('getUnshieldedBalanceTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 36 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0),
            alignment: _descriptor_2.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._getUnshieldedBalanceTest_0(context,
                                                                partialProofData,
                                                                color_0);
        partialProofData.output = { value: _descriptor_6.toValue(result_0), alignment: _descriptor_6.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      getUnshieldedBalanceGtTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`getUnshieldedBalanceGtTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('getUnshieldedBalanceGtTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 40 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('getUnshieldedBalanceGtTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 40 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('getUnshieldedBalanceGtTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 40 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._getUnshieldedBalanceGtTest_0(context,
                                                                  partialProofData,
                                                                  color_0,
                                                                  amount_0);
        partialProofData.output = { value: _descriptor_1.toValue(result_0), alignment: _descriptor_1.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      getUnshieldedBalanceLtTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`getUnshieldedBalanceLtTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('getUnshieldedBalanceLtTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 44 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('getUnshieldedBalanceLtTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 44 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('getUnshieldedBalanceLtTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 44 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._getUnshieldedBalanceLtTest_0(context,
                                                                  partialProofData,
                                                                  color_0,
                                                                  amount_0);
        partialProofData.output = { value: _descriptor_1.toValue(result_0), alignment: _descriptor_1.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      getUnshieldedBalanceGteTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`getUnshieldedBalanceGteTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('getUnshieldedBalanceGteTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 48 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('getUnshieldedBalanceGteTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 48 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('getUnshieldedBalanceGteTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 48 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._getUnshieldedBalanceGteTest_0(context,
                                                                   partialProofData,
                                                                   color_0,
                                                                   amount_0);
        partialProofData.output = { value: _descriptor_1.toValue(result_0), alignment: _descriptor_1.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      getUnshieldedBalanceLteTest: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`getUnshieldedBalanceLteTest: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const color_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('getUnshieldedBalanceLteTest',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 52 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(color_0.buffer instanceof ArrayBuffer && color_0.BYTES_PER_ELEMENT === 1 && color_0.length === 32)) {
          __compactRuntime.typeError('getUnshieldedBalanceLteTest',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 52 char 1',
                                     'Bytes<32>',
                                     color_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('getUnshieldedBalanceLteTest',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 52 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(color_0).concat(_descriptor_6.toValue(amount_0)),
            alignment: _descriptor_2.alignment().concat(_descriptor_6.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._getUnshieldedBalanceLteTest_0(context,
                                                                   partialProofData,
                                                                   color_0,
                                                                   amount_0);
        partialProofData.output = { value: _descriptor_1.toValue(result_0), alignment: _descriptor_1.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      receiveNightTokens: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`receiveNightTokens: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const amount_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('receiveNightTokens',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 56 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('receiveNightTokens',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 56 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_6.toValue(amount_0),
            alignment: _descriptor_6.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._receiveNightTokens_0(context,
                                                          partialProofData,
                                                          amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      sendNightTokensToUser: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`sendNightTokensToUser: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const amount_0 = args_1[1];
        const user_addr_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('sendNightTokensToUser',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 60 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('sendNightTokensToUser',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 60 char 1',
                                     'Uint<0..18446744073709551616>',
                                     amount_0)
        }
        if (!(typeof(user_addr_0) === 'object' && user_addr_0.bytes.buffer instanceof ArrayBuffer && user_addr_0.bytes.BYTES_PER_ELEMENT === 1 && user_addr_0.bytes.length === 32)) {
          __compactRuntime.typeError('sendNightTokensToUser',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 60 char 1',
                                     'struct UserAddress<bytes: Bytes<32>>',
                                     user_addr_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(amount_0).concat(_descriptor_4.toValue(user_addr_0)),
            alignment: _descriptor_0.alignment().concat(_descriptor_4.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._sendNightTokensToUser_0(context,
                                                             partialProofData,
                                                             amount_0,
                                                             user_addr_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      sendNightTokensToRecipient: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`sendNightTokensToRecipient: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const amount_0 = args_1[1];
        const recipient_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('sendNightTokensToRecipient',
                                     'argument 1 (as invoked from Typescript)',
                                     'unshielded.compact line 68 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('sendNightTokensToRecipient',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'unshielded.compact line 68 char 1',
                                     'Uint<0..18446744073709551616>',
                                     amount_0)
        }
        if (!(typeof(recipient_0) === 'object' && typeof(recipient_0.is_left) === 'boolean' && typeof(recipient_0.left) === 'object' && recipient_0.left.bytes.buffer instanceof ArrayBuffer && recipient_0.left.bytes.BYTES_PER_ELEMENT === 1 && recipient_0.left.bytes.length === 32 && typeof(recipient_0.right) === 'object' && recipient_0.right.bytes.buffer instanceof ArrayBuffer && recipient_0.right.bytes.BYTES_PER_ELEMENT === 1 && recipient_0.right.bytes.length === 32)) {
          __compactRuntime.typeError('sendNightTokensToRecipient',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'unshielded.compact line 68 char 1',
                                     'struct Either<is_left: Boolean, left: struct ContractAddress<bytes: Bytes<32>>, right: struct UserAddress<bytes: Bytes<32>>>',
                                     recipient_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(amount_0).concat(_descriptor_5.toValue(recipient_0)),
            alignment: _descriptor_0.alignment().concat(_descriptor_5.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._sendNightTokensToRecipient_0(context,
                                                                  partialProofData,
                                                                  amount_0,
                                                                  recipient_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = {
      mintUnshieldedToSelfTest: this.circuits.mintUnshieldedToSelfTest,
      mintUnshieldedToContractTest: this.circuits.mintUnshieldedToContractTest,
      mintUnshieldedToUserTest: this.circuits.mintUnshieldedToUserTest,
      sendUnshieldedToSelfTest: this.circuits.sendUnshieldedToSelfTest,
      sendUnshieldedToContractTest: this.circuits.sendUnshieldedToContractTest,
      sendUnshieldedToUserTest: this.circuits.sendUnshieldedToUserTest,
      receiveUnshieldedTest: this.circuits.receiveUnshieldedTest,
      getUnshieldedBalanceTest: this.circuits.getUnshieldedBalanceTest,
      getUnshieldedBalanceGtTest: this.circuits.getUnshieldedBalanceGtTest,
      getUnshieldedBalanceLtTest: this.circuits.getUnshieldedBalanceLtTest,
      getUnshieldedBalanceGteTest: this.circuits.getUnshieldedBalanceGteTest,
      getUnshieldedBalanceLteTest: this.circuits.getUnshieldedBalanceLteTest,
      receiveNightTokens: this.circuits.receiveNightTokens,
      sendNightTokensToUser: this.circuits.sendNightTokensToUser,
      sendNightTokensToRecipient: this.circuits.sendNightTokensToRecipient
    };
    this.provableCircuits = {
      mintUnshieldedToSelfTest: this.circuits.mintUnshieldedToSelfTest,
      mintUnshieldedToContractTest: this.circuits.mintUnshieldedToContractTest,
      mintUnshieldedToUserTest: this.circuits.mintUnshieldedToUserTest,
      sendUnshieldedToSelfTest: this.circuits.sendUnshieldedToSelfTest,
      sendUnshieldedToContractTest: this.circuits.sendUnshieldedToContractTest,
      sendUnshieldedToUserTest: this.circuits.sendUnshieldedToUserTest,
      receiveUnshieldedTest: this.circuits.receiveUnshieldedTest,
      getUnshieldedBalanceTest: this.circuits.getUnshieldedBalanceTest,
      getUnshieldedBalanceGtTest: this.circuits.getUnshieldedBalanceGtTest,
      getUnshieldedBalanceLtTest: this.circuits.getUnshieldedBalanceLtTest,
      getUnshieldedBalanceGteTest: this.circuits.getUnshieldedBalanceGteTest,
      getUnshieldedBalanceLteTest: this.circuits.getUnshieldedBalanceLteTest,
      receiveNightTokens: this.circuits.receiveNightTokens,
      sendNightTokensToUser: this.circuits.sendNightTokensToUser,
      sendNightTokensToRecipient: this.circuits.sendNightTokensToRecipient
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
    state_0.setOperation('mintUnshieldedToSelfTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('mintUnshieldedToContractTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('mintUnshieldedToUserTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('sendUnshieldedToSelfTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('sendUnshieldedToContractTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('sendUnshieldedToUserTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('receiveUnshieldedTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('getUnshieldedBalanceTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('getUnshieldedBalanceGtTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('getUnshieldedBalanceLtTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('getUnshieldedBalanceGteTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('getUnshieldedBalanceLteTest', new __compactRuntime.ContractOperation());
    state_0.setOperation('receiveNightTokens', new __compactRuntime.ContractOperation());
    state_0.setOperation('sendNightTokensToUser', new __compactRuntime.ContractOperation());
    state_0.setOperation('sendNightTokensToRecipient', new __compactRuntime.ContractOperation());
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
  _left_0(value_0) {
    return { is_left: true, left: value_0, right: { bytes: new Uint8Array(32) } };
  }
  _left_1(value_0) {
    return { is_left: true, left: value_0, right: new Uint8Array(32) };
  }
  _right_0(value_0) {
    return { is_left: false, left: { bytes: new Uint8Array(32) }, right: value_0 };
  }
  _nativeToken_0() {
    return new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  }
  _tokenType_0(domain_sep_0, contractAddress_0) {
    return this._persistentCommit_0([domain_sep_0, contractAddress_0.bytes],
                                    new Uint8Array([109, 105, 100, 110, 105, 103, 104, 116, 58, 100, 101, 114, 105, 118, 101, 95, 116, 111, 107, 101, 110, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  }
  async _mintUnshieldedToken_0(context,
                               partialProofData,
                               domainSep_0,
                               amount_0,
                               recipient_0)
  {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { swap: { n: 0 } },
                                       { idx: { cached: true,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_10.toValue(5n),
                                                                  alignment: _descriptor_10.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_2.toValue(domainSep_0),
                                                                                              alignment: _descriptor_2.alignment() }).encode() } },
                                       { dup: { n: 1 } },
                                       { dup: { n: 1 } },
                                       'member',
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(amount_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { swap: { n: 0 } },
                                       'neg',
                                       { branch: { skip: 4 } },
                                       { dup: { n: 2 } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: true,
                                                pushPath: false,
                                                path: [ { tag: 'stack' }] } },
                                       'add',
                                       { ins: { cached: true, n: 2 } },
                                       { swap: { n: 0 } }]);
    const color_0 = this._tokenType_0(domainSep_0,
                                      _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                partialProofData,
                                                                                                [
                                                                                                 { dup: { n: 2 } },
                                                                                                 { idx: { cached: true,
                                                                                                          pushPath: false,
                                                                                                          path: [
                                                                                                                 { tag: 'value',
                                                                                                                   value: { value: _descriptor_10.toValue(0n),
                                                                                                                            alignment: _descriptor_10.alignment() } }] } },
                                                                                                 { popeq: { cached: true,
                                                                                                            result: undefined } }]).value));
    const tmp_0 = this._left_1(color_0);
    const tmp_1 = amount_0;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { swap: { n: 0 } },
                                       { idx: { cached: true,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_10.toValue(8n),
                                                                  alignment: _descriptor_10.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.alignedConcat(
                                                                                              { value: _descriptor_8.toValue(tmp_0),
                                                                                                alignment: _descriptor_8.alignment() },
                                                                                              { value: _descriptor_5.toValue(recipient_0),
                                                                                                alignment: _descriptor_5.alignment() }
                                                                                            )).encode() } },
                                       { dup: { n: 1 } },
                                       { dup: { n: 1 } },
                                       'member',
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(tmp_1),
                                                                                              alignment: _descriptor_6.alignment() }).encode() } },
                                       { swap: { n: 0 } },
                                       'neg',
                                       { branch: { skip: 4 } },
                                       { dup: { n: 2 } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: true,
                                                pushPath: false,
                                                path: [ { tag: 'stack' }] } },
                                       'add',
                                       { ins: { cached: true, n: 2 } },
                                       { swap: { n: 0 } }]);
    if (recipient_0.is_left
        &&
        this._equal_0(recipient_0.left.bytes,
                      _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                partialProofData,
                                                                                [
                                                                                 { dup: { n: 2 } },
                                                                                 { idx: { cached: true,
                                                                                          pushPath: false,
                                                                                          path: [
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_10.toValue(0n),
                                                                                                            alignment: _descriptor_10.alignment() } }] } },
                                                                                 { popeq: { cached: true,
                                                                                            result: undefined } }]).value).bytes))
    {
      const tmp_2 = this._left_1(color_0);
      const tmp_3 = amount_0;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { swap: { n: 0 } },
                                         { idx: { cached: true,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_10.toValue(6n),
                                                                    alignment: _descriptor_10.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_2),
                                                                                                alignment: _descriptor_8.alignment() }).encode() } },
                                         { dup: { n: 1 } },
                                         { dup: { n: 1 } },
                                         'member',
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(tmp_3),
                                                                                                alignment: _descriptor_6.alignment() }).encode() } },
                                         { swap: { n: 0 } },
                                         'neg',
                                         { branch: { skip: 4 } },
                                         { dup: { n: 2 } },
                                         { dup: { n: 2 } },
                                         { idx: { cached: true,
                                                  pushPath: false,
                                                  path: [ { tag: 'stack' }] } },
                                         'add',
                                         { ins: { cached: true, n: 2 } },
                                         { swap: { n: 0 } }]);
    }
    return color_0;
  }
  async _sendUnshielded_0(context,
                          partialProofData,
                          color_0,
                          amount_0,
                          recipient_0)
  {
    const tmp_0 = this._left_1(color_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { swap: { n: 0 } },
                                       { idx: { cached: true,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_10.toValue(7n),
                                                                  alignment: _descriptor_10.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_0),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { dup: { n: 1 } },
                                       { dup: { n: 1 } },
                                       'member',
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                              alignment: _descriptor_6.alignment() }).encode() } },
                                       { swap: { n: 0 } },
                                       'neg',
                                       { branch: { skip: 4 } },
                                       { dup: { n: 2 } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: true,
                                                pushPath: false,
                                                path: [ { tag: 'stack' }] } },
                                       'add',
                                       { ins: { cached: true, n: 2 } },
                                       { swap: { n: 0 } }]);
    const tmp_1 = this._left_1(color_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { swap: { n: 0 } },
                                       { idx: { cached: true,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_10.toValue(8n),
                                                                  alignment: _descriptor_10.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.alignedConcat(
                                                                                              { value: _descriptor_8.toValue(tmp_1),
                                                                                                alignment: _descriptor_8.alignment() },
                                                                                              { value: _descriptor_5.toValue(recipient_0),
                                                                                                alignment: _descriptor_5.alignment() }
                                                                                            )).encode() } },
                                       { dup: { n: 1 } },
                                       { dup: { n: 1 } },
                                       'member',
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                              alignment: _descriptor_6.alignment() }).encode() } },
                                       { swap: { n: 0 } },
                                       'neg',
                                       { branch: { skip: 4 } },
                                       { dup: { n: 2 } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: true,
                                                pushPath: false,
                                                path: [ { tag: 'stack' }] } },
                                       'add',
                                       { ins: { cached: true, n: 2 } },
                                       { swap: { n: 0 } }]);
    if (recipient_0.is_left
        &&
        this._equal_1(recipient_0.left.bytes,
                      _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                partialProofData,
                                                                                [
                                                                                 { dup: { n: 2 } },
                                                                                 { idx: { cached: true,
                                                                                          pushPath: false,
                                                                                          path: [
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_10.toValue(0n),
                                                                                                            alignment: _descriptor_10.alignment() } }] } },
                                                                                 { popeq: { cached: true,
                                                                                            result: undefined } }]).value).bytes))
    {
      const tmp_2 = this._left_1(color_0);
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { swap: { n: 0 } },
                                         { idx: { cached: true,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_10.toValue(6n),
                                                                    alignment: _descriptor_10.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_2),
                                                                                                alignment: _descriptor_8.alignment() }).encode() } },
                                         { dup: { n: 1 } },
                                         { dup: { n: 1 } },
                                         'member',
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                                alignment: _descriptor_6.alignment() }).encode() } },
                                         { swap: { n: 0 } },
                                         'neg',
                                         { branch: { skip: 4 } },
                                         { dup: { n: 2 } },
                                         { dup: { n: 2 } },
                                         { idx: { cached: true,
                                                  pushPath: false,
                                                  path: [ { tag: 'stack' }] } },
                                         'add',
                                         { ins: { cached: true, n: 2 } },
                                         { swap: { n: 0 } }]);
    }
    return [];
  }
  async _receiveUnshielded_0(context, partialProofData, color_0, amount_0) {
    const tmp_0 = this._left_1(color_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { swap: { n: 0 } },
                                       { idx: { cached: true,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_10.toValue(6n),
                                                                  alignment: _descriptor_10.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_0),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { dup: { n: 1 } },
                                       { dup: { n: 1 } },
                                       'member',
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                              alignment: _descriptor_6.alignment() }).encode() } },
                                       { swap: { n: 0 } },
                                       'neg',
                                       { branch: { skip: 4 } },
                                       { dup: { n: 2 } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: true,
                                                pushPath: false,
                                                path: [ { tag: 'stack' }] } },
                                       'add',
                                       { ins: { cached: true, n: 2 } },
                                       { swap: { n: 0 } }]);
    return [];
  }
  async _unshieldedBalance_0(context, partialProofData, color_0) {
    const tmp_0 = this._left_1(color_0);
    return _descriptor_6.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { dup: { n: 2 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_10.toValue(5n),
                                                                                                 alignment: _descriptor_10.alignment() } }] } },
                                                                      { dup: { n: 0 } },
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_0),
                                                                                                                             alignment: _descriptor_8.alignment() }).encode() } },
                                                                      'member',
                                                                      { branch: { skip: 3 } },
                                                                      'pop',
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(0n),
                                                                                                                             alignment: _descriptor_6.alignment() }).encode() } },
                                                                      { jmp: { skip: 1 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_8.toValue(tmp_0),
                                                                                                 alignment: _descriptor_8.alignment() } }] } },
                                                                      { popeq: { cached: true,
                                                                                 result: undefined } }]).value);
  }
  async _unshieldedBalanceLt_0(context, partialProofData, color_0, amount_0) {
    const tmp_0 = this._left_1(color_0);
    return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { dup: { n: 2 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_10.toValue(5n),
                                                                                                 alignment: _descriptor_10.alignment() } }] } },
                                                                      { dup: { n: 0 } },
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_0),
                                                                                                                             alignment: _descriptor_8.alignment() }).encode() } },
                                                                      'member',
                                                                      { branch: { skip: 3 } },
                                                                      'pop',
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(0n),
                                                                                                                             alignment: _descriptor_6.alignment() }).encode() } },
                                                                      { jmp: { skip: 1 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_8.toValue(tmp_0),
                                                                                                 alignment: _descriptor_8.alignment() } }] } },
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                                                             alignment: _descriptor_6.alignment() }).encode() } },
                                                                      'lt',
                                                                      { popeq: { cached: true,
                                                                                 result: undefined } }]).value);
  }
  async _unshieldedBalanceGte_0(context, partialProofData, color_0, amount_0) {
    return !await this._unshieldedBalanceLt_0(context,
                                              partialProofData,
                                              color_0,
                                              amount_0);
  }
  async _unshieldedBalanceGt_0(context, partialProofData, color_0, amount_0) {
    const tmp_0 = this._left_1(color_0);
    return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(amount_0),
                                                                                                                             alignment: _descriptor_6.alignment() }).encode() } },
                                                                      { dup: { n: 3 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_10.toValue(5n),
                                                                                                 alignment: _descriptor_10.alignment() } }] } },
                                                                      { dup: { n: 0 } },
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(tmp_0),
                                                                                                                             alignment: _descriptor_8.alignment() }).encode() } },
                                                                      'member',
                                                                      { branch: { skip: 3 } },
                                                                      'pop',
                                                                      { push: { storage: false,
                                                                                value: __compactRuntime.StateValue.newCell({ value: _descriptor_6.toValue(0n),
                                                                                                                             alignment: _descriptor_6.alignment() }).encode() } },
                                                                      { jmp: { skip: 1 } },
                                                                      { idx: { cached: true,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_8.toValue(tmp_0),
                                                                                                 alignment: _descriptor_8.alignment() } }] } },
                                                                      'lt',
                                                                      { popeq: { cached: true,
                                                                                 result: undefined } }]).value);
  }
  async _unshieldedBalanceLte_0(context, partialProofData, color_0, amount_0) {
    return !await this._unshieldedBalanceGt_0(context,
                                              partialProofData,
                                              color_0,
                                              amount_0);
  }
  _persistentCommit_0(value_0, rand_0) {
    const result_0 = __compactRuntime.persistentCommit(_descriptor_7,
                                                       value_0,
                                                       rand_0);
    return result_0;
  }
  async _mintUnshieldedToSelfTest_0(context,
                                    partialProofData,
                                    domainSep_0,
                                    amount_0)
  {
    const color_0 = await this._mintUnshieldedToken_0(context,
                                                      partialProofData,
                                                      domainSep_0,
                                                      amount_0,
                                                      this._left_0(_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                                             partialProofData,
                                                                                                                             [
                                                                                                                              { dup: { n: 2 } },
                                                                                                                              { idx: { cached: true,
                                                                                                                                       pushPath: false,
                                                                                                                                       path: [
                                                                                                                                              { tag: 'value',
                                                                                                                                                value: { value: _descriptor_10.toValue(0n),
                                                                                                                                                         alignment: _descriptor_10.alignment() } }] } },
                                                                                                                              { popeq: { cached: true,
                                                                                                                                         result: undefined } }]).value)));
    return color_0;
  }
  async _mintUnshieldedToContractTest_0(context,
                                        partialProofData,
                                        domainSep_0,
                                        address_0,
                                        amount_0)
  {
    const color_0 = await this._mintUnshieldedToken_0(context,
                                                      partialProofData,
                                                      domainSep_0,
                                                      amount_0,
                                                      this._left_0(address_0));
    if (!this._equal_2(address_0,
                       _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                 partialProofData,
                                                                                 [
                                                                                  { dup: { n: 2 } },
                                                                                  { idx: { cached: true,
                                                                                           pushPath: false,
                                                                                           path: [
                                                                                                  { tag: 'value',
                                                                                                    value: { value: _descriptor_10.toValue(0n),
                                                                                                             alignment: _descriptor_10.alignment() } }] } },
                                                                                  { popeq: { cached: true,
                                                                                             result: undefined } }]).value)))
    {
      await this._receiveUnshielded_0(context,
                                      partialProofData,
                                      color_0,
                                      amount_0);
    }
    return color_0;
  }
  async _mintUnshieldedToUserTest_0(context,
                                    partialProofData,
                                    domainSep_0,
                                    address_0,
                                    amount_0)
  {
    return await this._mintUnshieldedToken_0(context,
                                             partialProofData,
                                             domainSep_0,
                                             amount_0,
                                             this._right_0(address_0));
  }
  async _sendUnshieldedToSelfTest_0(context, partialProofData, color_0, amount_0)
  {
    await this._sendUnshielded_0(context,
                                 partialProofData,
                                 color_0,
                                 amount_0,
                                 this._left_0(_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                        partialProofData,
                                                                                                        [
                                                                                                         { dup: { n: 2 } },
                                                                                                         { idx: { cached: true,
                                                                                                                  pushPath: false,
                                                                                                                  path: [
                                                                                                                         { tag: 'value',
                                                                                                                           value: { value: _descriptor_10.toValue(0n),
                                                                                                                                    alignment: _descriptor_10.alignment() } }] } },
                                                                                                         { popeq: { cached: true,
                                                                                                                    result: undefined } }]).value)));
    return [];
  }
  async _sendUnshieldedToContractTest_0(context,
                                        partialProofData,
                                        color_0,
                                        amount_0,
                                        address_0)
  {
    await this._sendUnshielded_0(context,
                                 partialProofData,
                                 color_0,
                                 amount_0,
                                 this._left_0(address_0));
    return [];
  }
  async _sendUnshieldedToUserTest_0(context,
                                    partialProofData,
                                    color_0,
                                    amount_0,
                                    address_0)
  {
    await this._sendUnshielded_0(context,
                                 partialProofData,
                                 color_0,
                                 amount_0,
                                 this._right_0(address_0));
    return [];
  }
  async _receiveUnshieldedTest_0(context, partialProofData, color_0, amount_0) {
    await this._receiveUnshielded_0(context, partialProofData, color_0, amount_0);
    return [];
  }
  async _getUnshieldedBalanceTest_0(context, partialProofData, color_0) {
    return await this._unshieldedBalance_0(context, partialProofData, color_0);
  }
  async _getUnshieldedBalanceGtTest_0(context,
                                      partialProofData,
                                      color_0,
                                      amount_0)
  {
    return await this._unshieldedBalanceGt_0(context,
                                             partialProofData,
                                             color_0,
                                             amount_0);
  }
  async _getUnshieldedBalanceLtTest_0(context,
                                      partialProofData,
                                      color_0,
                                      amount_0)
  {
    return await this._unshieldedBalanceLt_0(context,
                                             partialProofData,
                                             color_0,
                                             amount_0);
  }
  async _getUnshieldedBalanceGteTest_0(context,
                                       partialProofData,
                                       color_0,
                                       amount_0)
  {
    return await this._unshieldedBalanceGte_0(context,
                                              partialProofData,
                                              color_0,
                                              amount_0);
  }
  async _getUnshieldedBalanceLteTest_0(context,
                                       partialProofData,
                                       color_0,
                                       amount_0)
  {
    return await this._unshieldedBalanceLte_0(context,
                                              partialProofData,
                                              color_0,
                                              amount_0);
  }
  async _receiveNightTokens_0(context, partialProofData, amount_0) {
    await this._receiveUnshielded_0(context,
                                    partialProofData,
                                    new Uint8Array(32),
                                    amount_0);
    return [];
  }
  async _sendNightTokensToUser_0(context,
                                 partialProofData,
                                 amount_0,
                                 user_addr_0)
  {
    await this._sendUnshielded_0(context,
                                 partialProofData,
                                 new Uint8Array(32),
                                 amount_0,
                                 this._right_0(user_addr_0));
    return [];
  }
  async _sendNightTokensToRecipient_0(context,
                                      partialProofData,
                                      amount_0,
                                      recipient_0)
  {
    await this._sendUnshielded_0(context,
                                 partialProofData,
                                 this._nativeToken_0(),
                                 amount_0,
                                 recipient_0);
    return [];
  }
  _equal_0(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_1(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_2(x0, y0) {
    {
      let x1 = x0.bytes;
      let y1 = y0.bytes;
      if (!x1.every((x, i) => y1[i] === x)) { return false; }
    }
    return true;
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
  'getUnshieldedBalanceGtTest': '8c852892dfa17be7f7edb7be8c082104509f4ae4d154808d9697d9dda9cbc835',
  'getUnshieldedBalanceGteTest': 'bdf8b95caba1614231facc24f6743c6be0d7eff6c2553f4d00b43a87a3bb1424',
  'getUnshieldedBalanceLtTest': '995aadd1e766a272d5c2002fdba42e728f72683df6366f6054102553f8f22328',
  'getUnshieldedBalanceLteTest': 'cdb413d232d27e812007ac30dade2c4fb0892ce33268575c33e39f0a4dcf1d0c',
  'getUnshieldedBalanceTest': '76976272c25959a89773ecd08e1160aa9e528ed3512066a4ef00920046fdab47',
  'mintUnshieldedToContractTest': 'ab0bf9a76b13c0d3c1d87f908f3808f4183fd07c561843bceb91dce542f79855',
  'mintUnshieldedToSelfTest': '686bcc0d73a23264922c557bcf6655eee50ad8a4d1b891eabaf4cc3d4788d076',
  'mintUnshieldedToUserTest': 'ba4fd566cba45c8fcbca474368b8ff15cdea3b74cb326cd8497235f64c0e396f',
  'receiveNightTokens': 'cbde295ab5a2e46cd24200ad68bf1f887dbcf4b6548eda53f85b5289db7cc759',
  'receiveUnshieldedTest': '4c79a3cd19d9dae2962df0206d59b48c17ae7dafb58878f0923429e5233797eb',
  'sendNightTokensToRecipient': '28f0e69155eddd29cc59d4db2f55745ab028d087118c59c799e741cc8b375140',
  'sendNightTokensToUser': '6571faf177d8da6f21f664b2d26ea7099846af66762b6cb6048a7110916dcfa5',
  'sendUnshieldedToContractTest': '3a01e96809ba78ed72aeee8e064820d6c3fdc85bc9097653d354f87d6172e99c',
  'sendUnshieldedToSelfTest': 'b81cadeee7f9dd5457024308bc7614950d3694fae87f7bd53327ce9a6781749b',
  'sendUnshieldedToUserTest': 'ef86a73ffe903d3ed7d1aed34b99cc2e4be1307595ad567b28d1aff752899dd4',
};

export const circuitSignatures = {
  'mintUnshieldedToSelfTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Bytes', length: 32}},
  'mintUnshieldedToContractTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Struct', name: 'ContractAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}, {tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Bytes', length: 32}},
  'mintUnshieldedToUserTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Struct', name: 'UserAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}, {tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Bytes', length: 32}},
  'sendUnshieldedToSelfTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'sendUnshieldedToContractTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}, {tag: 'Struct', name: 'ContractAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Tuple', types: []}},
  'sendUnshieldedToUserTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}, {tag: 'Struct', name: 'UserAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Tuple', types: []}},
  'receiveUnshieldedTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'getUnshieldedBalanceTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}},
  'getUnshieldedBalanceGtTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Boolean'}},
  'getUnshieldedBalanceLtTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Boolean'}},
  'getUnshieldedBalanceGteTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Boolean'}},
  'getUnshieldedBalanceLteTest': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Boolean'}},
  'receiveNightTokens': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'sendNightTokensToUser': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Struct', name: 'UserAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Tuple', types: []}},
  'sendNightTokensToRecipient': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Struct', name: 'Either', elements: [{name: 'is_left', type: {tag: 'Boolean'}}, {name: 'left', type: {tag: 'Struct', name: 'ContractAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}}, {name: 'right', type: {tag: 'Struct', name: 'UserAddress', elements: [{name: 'bytes', type: {tag: 'Bytes', length: 32}}]}}]}], resultType: {tag: 'Tuple', types: []}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
