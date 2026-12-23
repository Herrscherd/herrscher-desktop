import { type CommandOutcome, type Failure, outcomeFailure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Reading, readingOutcome } from "../model/listing";
import { argvOf, type VerbInput } from "./argv";
import { type ActVerb, dataVerb, type Input, type ParamMap, type ReadVerb } from "./declare";

export function reply<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O> | ReadVerb<P, O, unknown>,
  input: Input<P, O>,
  language: Language,
): Promise<CommandOutcome> {
  return runCommand(argvOf(verb, input as VerbInput), language);
}

export async function read<P extends ParamMap, O extends readonly string[], T>(
  verb: ReadVerb<P, O, T>,
  input: Input<P, O>,
  language: Language,
): Promise<Reading<T>> {
  return readingOutcome(await reply(verb, input, language), verb.decode, verb.path.join(" "));
}

export async function act<P extends ParamMap, O extends readonly string[]>(
  verb: ActVerb<P, O>,
  input: Input<P, O>,
  language: Language,
): Promise<Failure | null> {
  return outcomeFailure(await reply(verb, input, language));
}

export function dataArgv(
  path: readonly string[],
  params: Record<string, string>,
  json: boolean,
): string[] {
  return argvOf(dataVerb(path, { json }), params);
}
