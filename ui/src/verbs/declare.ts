export type Decoder<T> = (text: string) => T | null;

export interface TextParam<R extends boolean = boolean> {
  readonly kind: "text";
  readonly required: R;
}

export interface NumberParam<R extends boolean = boolean> {
  readonly kind: "number";
  readonly required: R;
}

export interface FlagParam {
  readonly kind: "flag";
  readonly required: false;
}

export interface ListParam<R extends boolean = boolean> {
  readonly kind: "list";
  readonly required: R;
}

export type AnyParam = TextParam | NumberParam | FlagParam | ListParam;

export type ParamMap = Record<string, AnyParam>;

export type NoParams = Record<never, AnyParam>;

export type LooseParams = Record<string, TextParam<false>>;

export function text(required: true): TextParam<true>;
export function text(required?: false): TextParam<false>;
export function text(required = false): TextParam<boolean> {
  return { kind: "text", required };
}

export function number(required: true): NumberParam<true>;
export function number(required?: false): NumberParam<false>;
export function number(required = false): NumberParam<boolean> {
  return { kind: "number", required };
}

export function list(required: true): ListParam<true>;
export function list(required?: false): ListParam<false>;
export function list(required = false): ListParam<boolean> {
  return { kind: "list", required };
}

export function flag(): FlagParam {
  return { kind: "flag", required: false };
}

type ValueOf<X> = X extends TextParam
  ? string
  : X extends NumberParam
    ? number
    : X extends ListParam
      ? readonly string[]
      : X extends FlagParam
        ? boolean
        : never;

type RequiredNames<P extends ParamMap> = {
  [K in keyof P]-?: P[K] extends { required: true } ? K : never;
}[keyof P];

type Simplify<T> = { [K in keyof T]: T[K] } & {};

export type Named<P extends ParamMap> = Simplify<
  { [K in RequiredNames<P>]: ValueOf<P[K]> } & {
    [K in Exclude<keyof P, RequiredNames<P>>]?: ValueOf<P[K]>;
  }
>;

export type Operands<O extends readonly string[]> = { -readonly [K in keyof O]: string };

export type Input<P extends ParamMap, O extends readonly string[]> = Named<P> &
  (O extends readonly [] ? unknown : { operands: Operands<O> });

export type Merge<A extends ParamMap, B extends ParamMap> = Omit<A, keyof B> & B;

export interface VerbShape {
  readonly path: readonly string[];
  readonly params: ParamMap;
  readonly operands: readonly string[];
  readonly json: boolean;
  readonly open: boolean;
}

export interface ReadVerb<
  P extends ParamMap = ParamMap,
  O extends readonly string[] = readonly string[],
  T = unknown,
> extends VerbShape {
  readonly kind: "read";
  readonly params: P;
  readonly operands: O;
  readonly decode: Decoder<T>;
}

export interface ActVerb<
  P extends ParamMap = ParamMap,
  O extends readonly string[] = readonly string[],
> extends VerbShape {
  readonly kind: "act";
  readonly params: P;
  readonly operands: O;
}

export type AnyVerb =
  | ReadVerb<ParamMap, readonly string[], unknown>
  | ActVerb<ParamMap, readonly string[]>;

export interface VerbSpec<Q extends ParamMap, O extends readonly string[]> {
  params?: Q;
  operands?: O;
}

export interface ReadSpec<Q extends ParamMap, O extends readonly string[]> extends VerbSpec<Q, O> {
  json?: boolean;
}

export interface FamilySpec<Q extends ParamMap> {
  segment?: string;
  params?: Q;
  json?: boolean;
}

export interface Family<P extends ParamMap> {
  readonly path: readonly string[];
  readonly params: P;
  readonly json: boolean;
  with<Q extends ParamMap = NoParams>(spec?: FamilySpec<Q>): Family<Merge<P, Q>>;
  read<T, Q extends ParamMap = NoParams, const O extends readonly string[] = readonly []>(
    name: string,
    decode: Decoder<T>,
    spec?: ReadSpec<Q, O>,
  ): ReadVerb<Merge<P, Q>, O, T>;
  act<Q extends ParamMap = NoParams, const O extends readonly string[] = readonly []>(
    name: string,
    spec?: VerbSpec<Q, O>,
  ): ActVerb<Merge<P, Q>, O>;
}

const declared: AnyVerb[] = [];

export function declaredVerbs(): readonly AnyVerb[] {
  return declared;
}

function segmentsOf(path: string): string[] {
  return path.split(" ").filter((segment) => segment !== "");
}

function pathOf(base: readonly string[], name: string): readonly string[] {
  return [...base, ...segmentsOf(name)];
}

function makeFamily<P extends ParamMap>(
  path: readonly string[],
  params: P,
  json: boolean,
): Family<P> {
  return {
    path,
    params,
    json,
    with<Q extends ParamMap = NoParams>(spec: FamilySpec<Q> = {}): Family<Merge<P, Q>> {
      const childPath = spec.segment === undefined ? path : [...path, spec.segment];
      const childParams: Merge<P, Q> = { ...params, ...spec.params } as unknown as Merge<P, Q>;
      return makeFamily(childPath, childParams, spec.json ?? json);
    },
    read<T, Q extends ParamMap = NoParams, const O extends readonly string[] = readonly []>(
      name: string,
      decode: Decoder<T>,
      spec: ReadSpec<Q, O> = {},
    ): ReadVerb<Merge<P, Q>, O, T> {
      const verb: ReadVerb<Merge<P, Q>, O, T> = {
        kind: "read",
        path: pathOf(path, name),
        params: { ...params, ...spec.params } as unknown as Merge<P, Q>,
        operands: (spec.operands ?? []) as unknown as O,
        json: spec.json ?? json,
        open: false,
        decode,
      };
      declared.push(verb);
      return verb;
    },
    act<Q extends ParamMap = NoParams, const O extends readonly string[] = readonly []>(
      name: string,
      spec: VerbSpec<Q, O> = {},
    ): ActVerb<Merge<P, Q>, O> {
      const verb: ActVerb<Merge<P, Q>, O> = {
        kind: "act",
        path: pathOf(path, name),
        params: { ...params, ...spec.params } as unknown as Merge<P, Q>,
        operands: (spec.operands ?? []) as unknown as O,
        json: false,
        open: false,
      };
      declared.push(verb);
      return verb;
    },
  };
}

export function family(path: string, options: { json?: boolean } = {}): Family<NoParams> {
  return makeFamily(segmentsOf(path), {} as NoParams, options.json ?? false);
}

export function dataVerb<T>(
  path: readonly string[],
  options: { json?: boolean; decode: Decoder<T> },
): ReadVerb<LooseParams, readonly [], T>;
export function dataVerb(
  path: readonly string[],
  options?: { json?: boolean },
): ActVerb<LooseParams, readonly []>;
export function dataVerb<T>(
  path: readonly string[],
  options: { json?: boolean; decode?: Decoder<T> } = {},
): ReadVerb<LooseParams, readonly [], T> | ActVerb<LooseParams, readonly []> {
  const base = {
    path,
    params: {} as LooseParams,
    operands: [] as const,
    json: options.json ?? false,
    open: true,
  };
  if (options.decode === undefined) {
    return { ...base, kind: "act" };
  }
  return { ...base, kind: "read", decode: options.decode };
}
