import type * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';

export type Witnesses<PS> = {
}

export type ImpureCircuits<PS> = {
  mintUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               domainSep_0: Uint8Array,
                               address_0: { bytes: Uint8Array },
                               amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           address_0: { bytes: Uint8Array },
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  sendUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               color_0: Uint8Array,
                               amount_0: bigint,
                               address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint,
                           address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  receiveUnshieldedTest(context: __compactRuntime.CircuitContext<PS>,
                        color_0: Uint8Array,
                        amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  getUnshieldedBalanceTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  getUnshieldedBalanceGtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceGteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  receiveNightTokens(context: __compactRuntime.CircuitContext<PS>,
                     amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToUser(context: __compactRuntime.CircuitContext<PS>,
                        amount_0: bigint,
                        user_addr_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToRecipient(context: __compactRuntime.CircuitContext<PS>,
                             amount_0: bigint,
                             recipient_0: { is_left: boolean,
                                            left: { bytes: Uint8Array },
                                            right: { bytes: Uint8Array }
                                          }): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type ProvableCircuits<PS> = {
  mintUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               domainSep_0: Uint8Array,
                               address_0: { bytes: Uint8Array },
                               amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           address_0: { bytes: Uint8Array },
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  sendUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               color_0: Uint8Array,
                               amount_0: bigint,
                               address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint,
                           address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  receiveUnshieldedTest(context: __compactRuntime.CircuitContext<PS>,
                        color_0: Uint8Array,
                        amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  getUnshieldedBalanceTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  getUnshieldedBalanceGtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceGteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  receiveNightTokens(context: __compactRuntime.CircuitContext<PS>,
                     amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToUser(context: __compactRuntime.CircuitContext<PS>,
                        amount_0: bigint,
                        user_addr_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToRecipient(context: __compactRuntime.CircuitContext<PS>,
                             amount_0: bigint,
                             recipient_0: { is_left: boolean,
                                            left: { bytes: Uint8Array },
                                            right: { bytes: Uint8Array }
                                          }): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  mintUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               domainSep_0: Uint8Array,
                               address_0: { bytes: Uint8Array },
                               amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  mintUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           domainSep_0: Uint8Array,
                           address_0: { bytes: Uint8Array },
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  sendUnshieldedToSelfTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToContractTest(context: __compactRuntime.CircuitContext<PS>,
                               color_0: Uint8Array,
                               amount_0: bigint,
                               address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendUnshieldedToUserTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array,
                           amount_0: bigint,
                           address_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  receiveUnshieldedTest(context: __compactRuntime.CircuitContext<PS>,
                        color_0: Uint8Array,
                        amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  getUnshieldedBalanceTest(context: __compactRuntime.CircuitContext<PS>,
                           color_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  getUnshieldedBalanceGtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLtTest(context: __compactRuntime.CircuitContext<PS>,
                             color_0: Uint8Array,
                             amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceGteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  getUnshieldedBalanceLteTest(context: __compactRuntime.CircuitContext<PS>,
                              color_0: Uint8Array,
                              amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  receiveNightTokens(context: __compactRuntime.CircuitContext<PS>,
                     amount_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToUser(context: __compactRuntime.CircuitContext<PS>,
                        amount_0: bigint,
                        user_addr_0: { bytes: Uint8Array }): Promise<__compactRuntime.CircuitResults<PS, []>>;
  sendNightTokensToRecipient(context: __compactRuntime.CircuitContext<PS>,
                             amount_0: bigint,
                             recipient_0: { is_left: boolean,
                                            left: { bytes: Uint8Array },
                                            right: { bytes: Uint8Array }
                                          }): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type Ledger = {
}

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>): Promise<__compactRuntime.ConstructorResult<PS>>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
export declare const expectedVk: Record<string, string>;
export declare const circuitSignatures: __compactRuntime.CircuitSignatures;
export declare const declaredInterfaces: __compactRuntime.DeclaredInterfaces;
