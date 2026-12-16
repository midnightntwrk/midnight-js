import type * as __compactRuntime from '@midnightntwrk/compact-runtime-v1';

export type Witnesses<PS> = {
}

export type ImpureCircuits<PS> = {
  testBlockTimeLt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeLte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type ProvableCircuits<PS> = {
  testBlockTimeLt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeLte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  testBlockTimeLt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeGt(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  testBlockTimeLte(context: __compactRuntime.CircuitContext<PS>, time_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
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
