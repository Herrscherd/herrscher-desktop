import { type CommandOutcome, type Failure, outcomeFailure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Listing, type Reading, readingOutcome } from "../model/listing";
import { shellQuote } from "../model/shellQuote";
import { argvOf, type NamedInput, pluginArgv } from "./argv";
import type { ActVerb, AnyVerb, Decoder, Input, ParamMap, ReadVerb } from "./declare";

export interface VerbCall {
  readonly verb: AnyVerb;
  readonly input: NamedInput & { readonly operands?: readonly string[] };
}

export function callOf<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O, unknown>,
  input: Input<P, O>,
): VerbCall {
  return { verb, input: input as VerbCall["input"] };
}

export interface PluginCall {
  readonly path: readonly string[];
  readonly params: Record<string, string>;
  readonly json: boolean;
}

export type DaemonCall = VerbCall | PluginCall;

export function argvOfCall(call: DaemonCall): string[] {
  if ("path" in call) {
    return pluginArgv(call.path, call.params, call.json);
  }
  const { operands = [], ...named } = call.input;
  return argvOf(call.verb, named, operands);
}

export function sendCall(call: DaemonCall, language: Language): Promise<CommandOutcome> {
  return runCommand(argvOfCall(call), language);
}

export function reply<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O, unknown>,
  input: Input<P, O>,
  language: Language,
): Promise<CommandOutcome> {
  return sendCall(callOf(verb, input), language);
}

export function commandLine(call: DaemonCall): string {
  return ["herrscher", ...argvOfCall(call)].map(shellQuote).join(" ");
}

export function displayLine(call: DaemonCall): string {
  return operandLine(argvOfCall(call));
}

export function operandLine(words: readonly string[]): string {
  return ["herrscher", ...words].join(" ");
}

export function spacedLine(
  words: readonly string[],
  spaced: Readonly<Record<string, string | undefined>>,
  joined: Readonly<Record<string, string>> = {},
): string {
  const quoted = (value: string | undefined) => shellQuote(value ?? "");
  return operandLine([
    ...words.map(quoted),
    ...Object.entries(joined).map(([key, value]) => `--${key}=${quoted(value)}`),
    ...Object.entries(spaced).flatMap(([key, value]) => [`--${key}`, quoted(value)]),
  ]);
}

export async function callFailure(call: DaemonCall, language: Language): Promise<Failure | null> {
  return outcomeFailure(await sendCall(call, language));
}

export async function read<P extends ParamMap, O extends readonly string[], T>(
  verb: ReadVerb<P, O, T>,
  input: Input<P, O>,
  language: Language,
): Promise<Reading<T>> {
  return readingOutcome(await reply(verb, input, language), verb.decode, verb.path.join(" "));
}

export async function list<P extends ParamMap, O extends readonly string[], T>(
  verb: ReadVerb<P, O, T[]>,
  input: Input<P, O>,
  language: Language,
): Promise<Listing<T>> {
  const reading = await read(verb, input, language);
  return reading.ok ? { ok: true, items: reading.value } : reading;
}

export async function act<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O>,
  input: Input<P, O>,
  language: Language,
): Promise<Failure | null> {
  return callFailure(callOf(verb, input), language);
}

export function pluginCall(
  path: readonly string[],
  params: Record<string, string>,
  json: boolean,
): PluginCall {
  return { path, params, json };
}

export function pluginReply(call: PluginCall, language: Language): Promise<CommandOutcome> {
  return sendCall(call, language);
}

export async function pluginRead<T>(
  call: PluginCall,
  language: Language,
  decode: Decoder<T>,
): Promise<Reading<T>> {
  return readingOutcome(await sendCall(call, language), decode, call.path.join(" "));
}

export function pluginAct(call: PluginCall, language: Language): Promise<Failure | null> {
  return callFailure(call, language);
}
