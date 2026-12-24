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

export function argvOfCall(call: VerbCall): string[] {
  const { operands = [], ...named } = call.input;
  return argvOf(call.verb, named, operands);
}

export function sendCall(call: VerbCall, language: Language): Promise<CommandOutcome> {
  return runCommand(argvOfCall(call), language);
}

export function reply<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O, unknown>,
  input: Input<P, O>,
  language: Language,
): Promise<CommandOutcome> {
  return sendCall(callOf(verb, input), language);
}

export function commandLine(call: VerbCall): string {
  return ["herrscher", ...argvOfCall(call)].map(shellQuote).join(" ");
}

export function displayLine(call: VerbCall): string {
  return ["herrscher", ...argvOfCall(call)].join(" ");
}

export async function callFailure(call: VerbCall, language: Language): Promise<Failure | null> {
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

export interface PluginCall {
  readonly path: readonly string[];
  readonly params: Record<string, string>;
  readonly json: boolean;
}

export function pluginCall(
  path: readonly string[],
  params: Record<string, string>,
  json: boolean,
): PluginCall {
  return { path, params, json };
}

export function pluginReply(call: PluginCall, language: Language): Promise<CommandOutcome> {
  return runCommand(pluginArgv(call.path, call.params, call.json), language);
}

export async function pluginRead<T>(
  call: PluginCall,
  language: Language,
  decode: Decoder<T>,
): Promise<Reading<T>> {
  return readingOutcome(await pluginReply(call, language), decode, call.path.join(" "));
}

export async function pluginAct(call: PluginCall, language: Language): Promise<Failure | null> {
  return outcomeFailure(await pluginReply(call, language));
}
