import { type CommandOutcome, type Failure, outcomeFailure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Listing, type Reading, readingOutcome } from "../model/listing";
import { shellQuote } from "../model/shellQuote";
import { argvOf, pluginArgv, type VerbInput } from "./argv";
import type { ActVerb, AnyVerb, Input, ParamMap, ReadVerb } from "./declare";

export type Parse<T> = (text: string) => T | null;

export interface VerbCall {
  readonly verb: AnyVerb;
  readonly input: VerbInput;
}

export interface PluginCall {
  path: readonly string[];
  params: Record<string, string>;
  json: boolean;
}

export function pluginCall(
  path: readonly string[],
  params: Record<string, string>,
  json: boolean,
): PluginCall {
  return { path, params, json };
}

export function callOf<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O>,
  input: Input<P, O>,
): VerbCall {
  return { verb, input: input as VerbInput };
}

export function sendCall(call: VerbCall, language: Language): Promise<CommandOutcome> {
  return runCommand(argvOf(call.verb, call.input), language);
}

export async function callFailure(call: VerbCall, language: Language): Promise<Failure | null> {
  return outcomeFailure(await sendCall(call, language));
}

export function commandLine(call: VerbCall): string {
  return ["herrscher", ...argvOf(call.verb, call.input)].map(shellQuote).join(" ");
}

export function displayLine(call: VerbCall): string {
  return ["herrscher", ...argvOf(call.verb, call.input)].join(" ");
}

export function reply<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O>,
  input: Input<P, O>,
  language: Language,
): Promise<CommandOutcome> {
  return sendCall(callOf(verb, input), language);
}

export async function read<P extends ParamMap, O extends readonly string[], T>(
  verb: ReadVerb<P, O>,
  input: Input<P, O>,
  language: Language,
  parse: Parse<T>,
): Promise<Reading<T>> {
  return readingOutcome(await reply(verb, input, language), parse, verb.path.join(" "));
}

export async function list<P extends ParamMap, O extends readonly string[], T>(
  verb: ReadVerb<P, O>,
  input: Input<P, O>,
  language: Language,
  parse: Parse<T[]>,
): Promise<Listing<T>> {
  const reading = await read(verb, input, language, parse);
  return reading.ok ? { ok: true, items: reading.value } : reading;
}

export async function act<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O>,
  input: Input<P, O>,
  language: Language,
): Promise<Failure | null> {
  return outcomeFailure(await reply(verb, input, language));
}

export function pluginReply(call: PluginCall, language: Language): Promise<CommandOutcome> {
  return runCommand(pluginArgv(call.path, call.params, call.json), language);
}

export async function pluginRead<T>(
  call: PluginCall,
  language: Language,
  parse: Parse<T>,
): Promise<Reading<T>> {
  return readingOutcome(await pluginReply(call, language), parse, call.path.join(" "));
}

export async function pluginAct(call: PluginCall, language: Language): Promise<Failure | null> {
  return outcomeFailure(await pluginReply(call, language));
}
