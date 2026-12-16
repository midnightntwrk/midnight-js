import * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';
__compactRuntime.checkRuntimeVersion('0.23.0');

const _descriptor_0 = __compactRuntime.CompactTypeBoolean;

const _descriptor_1 = new __compactRuntime.CompactTypeBytes(32);

class _ZswapCoinPublicKey_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_2 = new _ZswapCoinPublicKey_0();

class _ContractAddress_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_3 = new _ContractAddress_0();

class _Either_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_2.alignment().concat(_descriptor_3.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_0.fromValue(value_0),
      left: _descriptor_2.fromValue(value_0),
      right: _descriptor_3.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_left).concat(_descriptor_2.toValue(value_0.left).concat(_descriptor_3.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_2.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_3.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_2.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_3.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_4 = new _Either_0();

const _descriptor_5 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

class _UnshieldedBurn_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_1.alignment().concat(_descriptor_5.alignment()));
  }
  fromValue(value_0) {
    return {
      sender: _descriptor_4.fromValue(value_0),
      tokenType: _descriptor_1.fromValue(value_0),
      amount: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.sender).concat(_descriptor_1.toValue(value_0.tokenType).concat(_descriptor_5.toValue(value_0.amount)));
  }
  get rawSerializedSize() {
    return 113;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.sender, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.tokenType, buffer_0, offset_0 + 65);
    _descriptor_5.serializeRaw(value_0.amount, buffer_0, offset_0 + 97);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 65);
    const val_2 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 97);
    return { sender: val_0, tokenType: val_1, amount: val_2 };
  }
}

const _descriptor_6 = new _UnshieldedBurn_0();

const _descriptor_7 = new __compactRuntime.CompactTypeBytes(113);

class _Paused_0 {
  alignment() {
    return [];
  }
  fromValue(value_0) {
    return {
    }
  }
  toValue(value_0) {
    return [];
  }
  get rawSerializedSize() {
    return 0;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
  }
  deserializeRaw(buffer_0, offset_0) {
    return { };
  }
}

const _descriptor_8 = new _Paused_0();

const _descriptor_9 = new __compactRuntime.CompactTypeBytes(0);

class _Unpaused_0 {
  alignment() {
    return [];
  }
  fromValue(value_0) {
    return {
    }
  }
  toValue(value_0) {
    return [];
  }
  get rawSerializedSize() {
    return 0;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
  }
  deserializeRaw(buffer_0, offset_0) {
    return { };
  }
}

const _descriptor_10 = new _Unpaused_0();

class _UnshieldedReceive_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_5.alignment())));
  }
  fromValue(value_0) {
    return {
      recipient: _descriptor_4.fromValue(value_0),
      domainSep: _descriptor_1.fromValue(value_0),
      tokenType: _descriptor_1.fromValue(value_0),
      amount: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.recipient).concat(_descriptor_1.toValue(value_0.domainSep).concat(_descriptor_1.toValue(value_0.tokenType).concat(_descriptor_5.toValue(value_0.amount))));
  }
  get rawSerializedSize() {
    return 145;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.recipient, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.domainSep, buffer_0, offset_0 + 65);
    _descriptor_1.serializeRaw(value_0.tokenType, buffer_0, offset_0 + 97);
    _descriptor_5.serializeRaw(value_0.amount, buffer_0, offset_0 + 129);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 65);
    const val_2 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 97);
    const val_3 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 129);
    return { recipient: val_0, domainSep: val_1, tokenType: val_2, amount: val_3 };
  }
}

const _descriptor_11 = new _UnshieldedReceive_0();

const _descriptor_12 = new __compactRuntime.CompactTypeBytes(145);

class _UnshieldedMint_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_5.alignment()));
  }
  fromValue(value_0) {
    return {
      domainSep: _descriptor_1.fromValue(value_0),
      tokenType: _descriptor_1.fromValue(value_0),
      amount: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.domainSep).concat(_descriptor_1.toValue(value_0.tokenType).concat(_descriptor_5.toValue(value_0.amount)));
  }
  get rawSerializedSize() {
    return 80;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.domainSep, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.tokenType, buffer_0, offset_0 + 32);
    _descriptor_5.serializeRaw(value_0.amount, buffer_0, offset_0 + 64);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 32);
    const val_2 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 64);
    return { domainSep: val_0, tokenType: val_1, amount: val_2 };
  }
}

const _descriptor_13 = new _UnshieldedMint_0();

const _descriptor_14 = new __compactRuntime.CompactTypeBytes(80);

class _Maybe_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_5.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_0.fromValue(value_0),
      value: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_some).concat(_descriptor_5.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 17;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_5.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_15 = new _Maybe_0();

class _ShieldedBurn_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_15.alignment());
  }
  fromValue(value_0) {
    return {
      nullifier: _descriptor_1.fromValue(value_0),
      amount: _descriptor_15.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.nullifier).concat(_descriptor_15.toValue(value_0.amount));
  }
  get rawSerializedSize() {
    return 49;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.nullifier, buffer_0, offset_0);
    _descriptor_15.serializeRaw(value_0.amount, buffer_0, offset_0 + 32);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_15.deserializeRaw(buffer_0, offset_0 + 32);
    return { nullifier: val_0, amount: val_1 };
  }
}

const _descriptor_16 = new _ShieldedBurn_0();

const _descriptor_17 = new __compactRuntime.CompactTypeBytes(49);

class _UnshieldedSpend_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_5.alignment())));
  }
  fromValue(value_0) {
    return {
      sender: _descriptor_4.fromValue(value_0),
      domainSep: _descriptor_1.fromValue(value_0),
      tokenType: _descriptor_1.fromValue(value_0),
      amount: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.sender).concat(_descriptor_1.toValue(value_0.domainSep).concat(_descriptor_1.toValue(value_0.tokenType).concat(_descriptor_5.toValue(value_0.amount))));
  }
  get rawSerializedSize() {
    return 145;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_4.serializeRaw(value_0.sender, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.domainSep, buffer_0, offset_0 + 65);
    _descriptor_1.serializeRaw(value_0.tokenType, buffer_0, offset_0 + 97);
    _descriptor_5.serializeRaw(value_0.amount, buffer_0, offset_0 + 129);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_4.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 65);
    const val_2 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 97);
    const val_3 = _descriptor_5.deserializeRaw(buffer_0, offset_0 + 129);
    return { sender: val_0, domainSep: val_1, tokenType: val_2, amount: val_3 };
  }
}

const _descriptor_18 = new _UnshieldedSpend_0();

const _descriptor_19 = new __compactRuntime.CompactTypeBytes(512);

class _Maybe_1 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_19.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_0.fromValue(value_0),
      value: _descriptor_19.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_some).concat(_descriptor_19.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 513;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_19.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_19.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_20 = new _Maybe_1();

class _Maybe_2 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_1.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_0.fromValue(value_0),
      value: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_some).concat(_descriptor_1.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 33;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_21 = new _Maybe_2();

class _ShieldedReceive_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_20.alignment().concat(_descriptor_21.alignment()));
  }
  fromValue(value_0) {
    return {
      commitment: _descriptor_1.fromValue(value_0),
      ciphertext: _descriptor_20.fromValue(value_0),
      contractAddress: _descriptor_21.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.commitment).concat(_descriptor_20.toValue(value_0.ciphertext).concat(_descriptor_21.toValue(value_0.contractAddress)));
  }
  get rawSerializedSize() {
    return 578;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.commitment, buffer_0, offset_0);
    _descriptor_20.serializeRaw(value_0.ciphertext, buffer_0, offset_0 + 32);
    _descriptor_21.serializeRaw(value_0.contractAddress, buffer_0, offset_0 + 545);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_20.deserializeRaw(buffer_0, offset_0 + 32);
    const val_2 = _descriptor_21.deserializeRaw(buffer_0, offset_0 + 545);
    return { commitment: val_0, ciphertext: val_1, contractAddress: val_2 };
  }
}

const _descriptor_22 = new _ShieldedReceive_0();

const _descriptor_23 = new __compactRuntime.CompactTypeBytes(578);

class _ShieldedMint_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_15.alignment()));
  }
  fromValue(value_0) {
    return {
      commitment: _descriptor_1.fromValue(value_0),
      domainSep: _descriptor_1.fromValue(value_0),
      amount: _descriptor_15.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.commitment).concat(_descriptor_1.toValue(value_0.domainSep).concat(_descriptor_15.toValue(value_0.amount)));
  }
  get rawSerializedSize() {
    return 81;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.commitment, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.domainSep, buffer_0, offset_0 + 32);
    _descriptor_15.serializeRaw(value_0.amount, buffer_0, offset_0 + 64);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 32);
    const val_2 = _descriptor_15.deserializeRaw(buffer_0, offset_0 + 64);
    return { commitment: val_0, domainSep: val_1, amount: val_2 };
  }
}

const _descriptor_24 = new _ShieldedMint_0();

const _descriptor_25 = new __compactRuntime.CompactTypeBytes(81);

const _descriptor_26 = new __compactRuntime.CompactTypeBytes(256);

class _Misc_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_26.alignment());
  }
  fromValue(value_0) {
    return {
      name: _descriptor_1.fromValue(value_0),
      payload: _descriptor_26.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.name).concat(_descriptor_26.toValue(value_0.payload));
  }
  get rawSerializedSize() {
    return 288;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.name, buffer_0, offset_0);
    _descriptor_26.serializeRaw(value_0.payload, buffer_0, offset_0 + 32);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_26.deserializeRaw(buffer_0, offset_0 + 32);
    return { name: val_0, payload: val_1 };
  }
}

const _descriptor_27 = new _Misc_0();

const _descriptor_28 = new __compactRuntime.CompactTypeBytes(288);

class _ShieldedSpend_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      nullifier: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.nullifier);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.nullifier, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    return { nullifier: val_0 };
  }
}

const _descriptor_29 = new _ShieldedSpend_0();

const _descriptor_30 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

class _Either_1 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_0.fromValue(value_0),
      left: _descriptor_1.fromValue(value_0),
      right: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_left).concat(_descriptor_1.toValue(value_0.left).concat(_descriptor_1.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_1.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_1.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_1.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_31 = new _Either_1();

class _UserAddress_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.bytes);
  }
  get rawSerializedSize() {
    return 32;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_1.serializeRaw(value_0.bytes, buffer_0, offset_0);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_1.deserializeRaw(buffer_0, offset_0);
    return { bytes: val_0 };
  }
}

const _descriptor_32 = new _UserAddress_0();

class _Either_2 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_3.alignment().concat(_descriptor_32.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_0.fromValue(value_0),
      left: _descriptor_3.fromValue(value_0),
      right: _descriptor_32.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_left).concat(_descriptor_3.toValue(value_0.left).concat(_descriptor_32.toValue(value_0.right)));
  }
  get rawSerializedSize() {
    return 65;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_left, buffer_0, offset_0);
    _descriptor_3.serializeRaw(value_0.left, buffer_0, offset_0 + 1);
    _descriptor_32.serializeRaw(value_0.right, buffer_0, offset_0 + 33);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_3.deserializeRaw(buffer_0, offset_0 + 1);
    const val_2 = _descriptor_32.deserializeRaw(buffer_0, offset_0 + 33);
    return { is_left: val_0, left: val_1, right: val_2 };
  }
}

const _descriptor_33 = new _Either_2();

class _Maybe_3 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_33.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_0.fromValue(value_0),
      value: _descriptor_33.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.is_some).concat(_descriptor_33.toValue(value_0.value));
  }
  get rawSerializedSize() {
    return 66;
  }
  serializeRaw(value_0, buffer_0, offset_0) {
    _descriptor_0.serializeRaw(value_0.is_some, buffer_0, offset_0);
    _descriptor_33.serializeRaw(value_0.value, buffer_0, offset_0 + 1);
  }
  deserializeRaw(buffer_0, offset_0) {
    const val_0 = _descriptor_0.deserializeRaw(buffer_0, offset_0);
    const val_1 = _descriptor_33.deserializeRaw(buffer_0, offset_0 + 1);
    return { is_some: val_0, value: val_1 };
  }
}

const _descriptor_34 = new _Maybe_3();

const _descriptor_35 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

const _descriptor_36 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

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
      emitMisc: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`emitMisc: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const name_0 = args_1[1];
        const payload_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitMisc',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 3 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(name_0.buffer instanceof ArrayBuffer && name_0.BYTES_PER_ELEMENT === 1 && name_0.length === 32)) {
          __compactRuntime.typeError('emitMisc',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 3 char 1',
                                     'Bytes<32>',
                                     name_0)
        }
        if (!(payload_0.buffer instanceof ArrayBuffer && payload_0.BYTES_PER_ELEMENT === 1 && payload_0.length === 256)) {
          __compactRuntime.typeError('emitMisc',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'events.compact line 3 char 1',
                                     'Bytes<256>',
                                     payload_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(name_0).concat(_descriptor_26.toValue(payload_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_26.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitMisc_0(context,
                                                partialProofData,
                                                name_0,
                                                payload_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitShieldedSpend: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`emitShieldedSpend: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const nullifier_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitShieldedSpend',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 7 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(nullifier_0.buffer instanceof ArrayBuffer && nullifier_0.BYTES_PER_ELEMENT === 1 && nullifier_0.length === 32)) {
          __compactRuntime.typeError('emitShieldedSpend',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 7 char 1',
                                     'Bytes<32>',
                                     nullifier_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(nullifier_0),
            alignment: _descriptor_1.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitShieldedSpend_0(context,
                                                         partialProofData,
                                                         nullifier_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitShieldedReceive: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`emitShieldedReceive: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const commitment_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitShieldedReceive',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 11 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(commitment_0.buffer instanceof ArrayBuffer && commitment_0.BYTES_PER_ELEMENT === 1 && commitment_0.length === 32)) {
          __compactRuntime.typeError('emitShieldedReceive',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 11 char 1',
                                     'Bytes<32>',
                                     commitment_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(commitment_0),
            alignment: _descriptor_1.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitShieldedReceive_0(context,
                                                           partialProofData,
                                                           commitment_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitShieldedMint: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`emitShieldedMint: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const commitment_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitShieldedMint',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 19 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(commitment_0.buffer instanceof ArrayBuffer && commitment_0.BYTES_PER_ELEMENT === 1 && commitment_0.length === 32)) {
          __compactRuntime.typeError('emitShieldedMint',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 19 char 1',
                                     'Bytes<32>',
                                     commitment_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(commitment_0),
            alignment: _descriptor_1.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitShieldedMint_0(context,
                                                        partialProofData,
                                                        commitment_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitShieldedBurn: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`emitShieldedBurn: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const nullifier_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitShieldedBurn',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 27 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(nullifier_0.buffer instanceof ArrayBuffer && nullifier_0.BYTES_PER_ELEMENT === 1 && nullifier_0.length === 32)) {
          __compactRuntime.typeError('emitShieldedBurn',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 27 char 1',
                                     'Bytes<32>',
                                     nullifier_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(nullifier_0),
            alignment: _descriptor_1.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitShieldedBurn_0(context,
                                                        partialProofData,
                                                        nullifier_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitUnshieldedSpend: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`emitUnshieldedSpend: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const tokenType_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitUnshieldedSpend',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 34 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(tokenType_0.buffer instanceof ArrayBuffer && tokenType_0.BYTES_PER_ELEMENT === 1 && tokenType_0.length === 32)) {
          __compactRuntime.typeError('emitUnshieldedSpend',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 34 char 1',
                                     'Bytes<32>',
                                     tokenType_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('emitUnshieldedSpend',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'events.compact line 34 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(tokenType_0).concat(_descriptor_5.toValue(amount_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_5.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitUnshieldedSpend_0(context,
                                                           partialProofData,
                                                           tokenType_0,
                                                           amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitUnshieldedReceive: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`emitUnshieldedReceive: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const tokenType_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitUnshieldedReceive',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 39 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(tokenType_0.buffer instanceof ArrayBuffer && tokenType_0.BYTES_PER_ELEMENT === 1 && tokenType_0.length === 32)) {
          __compactRuntime.typeError('emitUnshieldedReceive',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 39 char 1',
                                     'Bytes<32>',
                                     tokenType_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('emitUnshieldedReceive',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'events.compact line 39 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(tokenType_0).concat(_descriptor_5.toValue(amount_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_5.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitUnshieldedReceive_0(context,
                                                             partialProofData,
                                                             tokenType_0,
                                                             amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitUnshieldedMint: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`emitUnshieldedMint: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const tokenType_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitUnshieldedMint',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 44 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(tokenType_0.buffer instanceof ArrayBuffer && tokenType_0.BYTES_PER_ELEMENT === 1 && tokenType_0.length === 32)) {
          __compactRuntime.typeError('emitUnshieldedMint',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 44 char 1',
                                     'Bytes<32>',
                                     tokenType_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('emitUnshieldedMint',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'events.compact line 44 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(tokenType_0).concat(_descriptor_5.toValue(amount_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_5.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitUnshieldedMint_0(context,
                                                          partialProofData,
                                                          tokenType_0,
                                                          amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitUnshieldedBurn: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`emitUnshieldedBurn: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const tokenType_0 = args_1[1];
        const amount_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitUnshieldedBurn',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 48 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(tokenType_0.buffer instanceof ArrayBuffer && tokenType_0.BYTES_PER_ELEMENT === 1 && tokenType_0.length === 32)) {
          __compactRuntime.typeError('emitUnshieldedBurn',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'events.compact line 48 char 1',
                                     'Bytes<32>',
                                     tokenType_0)
        }
        if (!(typeof(amount_0) === 'bigint' && amount_0 >= 0n && amount_0 <= 340282366920938463463374607431768211455n)) {
          __compactRuntime.typeError('emitUnshieldedBurn',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'events.compact line 48 char 1',
                                     'Uint<0..340282366920938463463374607431768211456>',
                                     amount_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(tokenType_0).concat(_descriptor_5.toValue(amount_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_5.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitUnshieldedBurn_0(context,
                                                          partialProofData,
                                                          tokenType_0,
                                                          amount_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      emitLifecycle: async (...args_1) => {
        if (args_1.length !== 1) {
          throw new __compactRuntime.CompactError(`emitLifecycle: expected 1 argument (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('emitLifecycle',
                                     'argument 1 (as invoked from Typescript)',
                                     'events.compact line 53 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: { value: [], alignment: [] },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._emitLifecycle_0(context, partialProofData);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = {
      emitMisc: this.circuits.emitMisc,
      emitShieldedSpend: this.circuits.emitShieldedSpend,
      emitShieldedReceive: this.circuits.emitShieldedReceive,
      emitShieldedMint: this.circuits.emitShieldedMint,
      emitShieldedBurn: this.circuits.emitShieldedBurn,
      emitUnshieldedSpend: this.circuits.emitUnshieldedSpend,
      emitUnshieldedReceive: this.circuits.emitUnshieldedReceive,
      emitUnshieldedMint: this.circuits.emitUnshieldedMint,
      emitUnshieldedBurn: this.circuits.emitUnshieldedBurn,
      emitLifecycle: this.circuits.emitLifecycle
    };
    this.provableCircuits = {
      emitMisc: this.circuits.emitMisc,
      emitShieldedSpend: this.circuits.emitShieldedSpend,
      emitShieldedReceive: this.circuits.emitShieldedReceive,
      emitShieldedMint: this.circuits.emitShieldedMint,
      emitShieldedBurn: this.circuits.emitShieldedBurn,
      emitUnshieldedSpend: this.circuits.emitUnshieldedSpend,
      emitUnshieldedReceive: this.circuits.emitUnshieldedReceive,
      emitUnshieldedMint: this.circuits.emitUnshieldedMint,
      emitUnshieldedBurn: this.circuits.emitUnshieldedBurn,
      emitLifecycle: this.circuits.emitLifecycle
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
    state_0.setOperation('emitMisc', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitShieldedSpend', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitShieldedReceive', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitShieldedMint', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitShieldedBurn', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitUnshieldedSpend', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitUnshieldedReceive', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitUnshieldedMint', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitUnshieldedBurn', new __compactRuntime.ContractOperation());
    state_0.setOperation('emitLifecycle', new __compactRuntime.ContractOperation());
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
  _some_0(value_0) { return { is_some: true, value: value_0 }; }
  _none_0() { return { is_some: false, value: new Uint8Array(512) }; }
  _none_1() { return { is_some: false, value: new Uint8Array(32) }; }
  _left_0(value_0) {
    return { is_left: true, left: value_0, right: { bytes: new Uint8Array(32) } };
  }
  async _emitMisc_0(context, partialProofData, name_0, payload_0) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(10n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_28.toValue(__compactRuntime.serializeRaw(_descriptor_27,
                                                                                                                                                                                                                                                                                                                                                           { name:
                                                                                                                                                                                                                                                                                                                                                               name_0,
                                                                                                                                                                                                                                                                                                                                                             payload:
                                                                                                                                                                                                                                                                                                                                                               payload_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_28.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitShieldedSpend_0(context, partialProofData, nullifier_0) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(0n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(__compactRuntime.serializeRaw(_descriptor_29,
                                                                                                                                                                                                                                                                                                                                                          { nullifier:
                                                                                                                                                                                                                                                                                                                                                              nullifier_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_1.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitShieldedReceive_0(context, partialProofData, commitment_0) {
    let t_1, t_2, t_0;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(1n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_23.toValue(__compactRuntime.serializeRaw(_descriptor_22,
                                                                                                                                                                                                                                                                                                                                                           (t_1 = commitment_0,
                                                                                                                                                                                                                                                                                                                                                            (t_2 = this._none_1(),
                                                                                                                                                                                                                                                                                                                                                             (t_0 = this._none_0(),
                                                                                                                                                                                                                                                                                                                                                              { commitment:
                                                                                                                                                                                                                                                                                                                                                                  t_1,
                                                                                                                                                                                                                                                                                                                                                                ciphertext:
                                                                                                                                                                                                                                                                                                                                                                  t_0,
                                                                                                                                                                                                                                                                                                                                                                contractAddress:
                                                                                                                                                                                                                                                                                                                                                                  t_2 }))))),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_23.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitShieldedMint_0(context, partialProofData, commitment_0) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(2n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_25.toValue(__compactRuntime.serializeRaw(_descriptor_24,
                                                                                                                                                                                                                                                                                                                                                           { commitment:
                                                                                                                                                                                                                                                                                                                                                               commitment_0,
                                                                                                                                                                                                                                                                                                                                                             domainSep:
                                                                                                                                                                                                                                                                                                                                                               new Uint8Array(32),
                                                                                                                                                                                                                                                                                                                                                             amount:
                                                                                                                                                                                                                                                                                                                                                               this._some_0(1n) })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_25.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitShieldedBurn_0(context, partialProofData, nullifier_0) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(3n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_17.toValue(__compactRuntime.serializeRaw(_descriptor_16,
                                                                                                                                                                                                                                                                                                                                                           { nullifier:
                                                                                                                                                                                                                                                                                                                                                               nullifier_0,
                                                                                                                                                                                                                                                                                                                                                             amount:
                                                                                                                                                                                                                                                                                                                                                               this._some_0(1n) })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_17.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitUnshieldedSpend_0(context, partialProofData, tokenType_0, amount_0)
  {
    const sender_0 = this._left_0({ bytes: new Uint8Array(32) });
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(4n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_12.toValue(__compactRuntime.serializeRaw(_descriptor_18,
                                                                                                                                                                                                                                                                                                                                                           { sender:
                                                                                                                                                                                                                                                                                                                                                               sender_0,
                                                                                                                                                                                                                                                                                                                                                             domainSep:
                                                                                                                                                                                                                                                                                                                                                               new Uint8Array(32),
                                                                                                                                                                                                                                                                                                                                                             tokenType:
                                                                                                                                                                                                                                                                                                                                                               tokenType_0,
                                                                                                                                                                                                                                                                                                                                                             amount:
                                                                                                                                                                                                                                                                                                                                                               amount_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_12.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitUnshieldedReceive_0(context,
                                 partialProofData,
                                 tokenType_0,
                                 amount_0)
  {
    const recipient_0 = this._left_0({ bytes: new Uint8Array(32) });
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(5n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_12.toValue(__compactRuntime.serializeRaw(_descriptor_11,
                                                                                                                                                                                                                                                                                                                                                           { recipient:
                                                                                                                                                                                                                                                                                                                                                               recipient_0,
                                                                                                                                                                                                                                                                                                                                                             domainSep:
                                                                                                                                                                                                                                                                                                                                                               new Uint8Array(32),
                                                                                                                                                                                                                                                                                                                                                             tokenType:
                                                                                                                                                                                                                                                                                                                                                               tokenType_0,
                                                                                                                                                                                                                                                                                                                                                             amount:
                                                                                                                                                                                                                                                                                                                                                               amount_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_12.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitUnshieldedMint_0(context, partialProofData, tokenType_0, amount_0)
  {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(6n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_14.toValue(__compactRuntime.serializeRaw(_descriptor_13,
                                                                                                                                                                                                                                                                                                                                                           { domainSep:
                                                                                                                                                                                                                                                                                                                                                               new Uint8Array(32),
                                                                                                                                                                                                                                                                                                                                                             tokenType:
                                                                                                                                                                                                                                                                                                                                                               tokenType_0,
                                                                                                                                                                                                                                                                                                                                                             amount:
                                                                                                                                                                                                                                                                                                                                                               amount_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_14.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitUnshieldedBurn_0(context, partialProofData, tokenType_0, amount_0)
  {
    const sender_0 = this._left_0({ bytes: new Uint8Array(32) });
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(7n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_7.toValue(__compactRuntime.serializeRaw(_descriptor_6,
                                                                                                                                                                                                                                                                                                                                                          { sender:
                                                                                                                                                                                                                                                                                                                                                              sender_0,
                                                                                                                                                                                                                                                                                                                                                            tokenType:
                                                                                                                                                                                                                                                                                                                                                              tokenType_0,
                                                                                                                                                                                                                                                                                                                                                            amount:
                                                                                                                                                                                                                                                                                                                                                              amount_0 })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_7.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
  }
  async _emitLifecycle_0(context, partialProofData) {
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(8n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_9.toValue(__compactRuntime.serializeRaw(_descriptor_8,
                                                                                                                                                                                                                                                                                                                                                          {  })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_9.alignment() }))
                                                          .encode() } },
                                       'log']);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_36.toValue(1n),
                                                                                                           alignment: _descriptor_36.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_35.toValue(9n),
                                                                                                                                                                                                     alignment: _descriptor_35.alignment() })).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_9.toValue(__compactRuntime.serializeRaw(_descriptor_10,
                                                                                                                                                                                                                                                                                                                                                          {  })),
                                                                                                                                                                                                                                                                                               alignment: _descriptor_9.alignment() }))
                                                          .encode() } },
                                       'log']);
    return [];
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
  'emitLifecycle': '6ed6607ece7eed40bf475a1c690c45c0484d1c83b6f537cc7f43a0335c27f500',
  'emitMisc': '47180275e184ef7a7a5dbef6e5c96032112c7a6cc97d86ed447e42d6dbb4e37b',
  'emitShieldedBurn': 'b4c1826d87ccf76d02f6702f921fc4836a108625dd0852111aa1eea729e3b773',
  'emitShieldedMint': '44322b7d47f9bed1bb455d6ed63d48a036d7df9d03a53b7ca1b472fe54b0fb66',
  'emitShieldedReceive': '6124a5d55b1cf2a858890bda3bd0775d823c81dfba7373c9ec19dbd24c49bf12',
  'emitShieldedSpend': '40fffc840b7cf114cd781aed4582701c93a3b03d4df850b2b93c5a4857f17e7c',
  'emitUnshieldedBurn': 'c5f739860b624f23446c6c139f66738e169e9a9dc66e748bdfa18e8187d67aa9',
  'emitUnshieldedMint': 'd5da1c699c2aee0d50c2845c8515d4a9163ee2dd4c98b54740e1856be07b6d9d',
  'emitUnshieldedReceive': '160eb0105737ff0e08bfa8a295be91b50bec6d79f66dedd78c5b85da73a360d4',
  'emitUnshieldedSpend': '13f479aeef5531adefaf408b348ce6c26367c520511061ede503bc44c7e8d014',
};

export const circuitSignatures = {
  'emitMisc': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 256}], resultType: {tag: 'Tuple', types: []}},
  'emitShieldedSpend': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'emitShieldedReceive': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'emitShieldedMint': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'emitShieldedBurn': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'emitUnshieldedSpend': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'emitUnshieldedReceive': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'emitUnshieldedMint': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'emitUnshieldedBurn': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Tuple', types: []}},
  'emitLifecycle': {pure: false, provable: true, argumentTypes: [], resultType: {tag: 'Tuple', types: []}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
