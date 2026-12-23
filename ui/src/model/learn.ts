import type { CommandOutcome } from "../daemon";
import type { Language } from "../i18n";
import { argvOf } from "../verbs/argv";
import { reply } from "../verbs/call";
import { family, text } from "../verbs/declare";
import { type Reading, readingOutcome } from "./listing";

export const learnSetting = "TERMINAL_LEARN";

const envFamily = family("env");
export const learnReadVerb = envFamily.read("get", parseLearnSetting, {
  params: { key: text() },
});
const learnWriteVerb = envFamily.act("set", { params: { key: text(true), value: text(true) } });

const defaultEnabled = true;
const trueWords: readonly string[] = ["1", "t", "T", "TRUE", "true", "True"];
const falseWords: readonly string[] = ["0", "f", "F", "FALSE", "false", "False"];

const unsetReasons: readonly string[] = [
  "le fichier de réglages ne règle pas cette variable",
  "the settings file does not set this variable",
];

export async function readLearnSetting(language: Language): Promise<Reading<boolean>> {
  return learnReadingOutcome(await reply(learnReadVerb, { key: learnSetting }, language));
}

export function learnReadingOutcome(outcome: CommandOutcome): Reading<boolean> {
  if (
    outcome.ok &&
    outcome.reply.kind === "refused" &&
    unsetReasons.includes(outcome.reply.reason.trim())
  ) {
    return { ok: true, value: defaultEnabled };
  }
  return readingOutcome(outcome, learnReadVerb.decode, learnReadVerb.path.join(" "));
}

export function parseLearnSetting(text: string): boolean {
  const line = text.split("\n").find((candidate) => candidate.startsWith(`${learnSetting}=`));
  if (line === undefined) {
    return defaultEnabled;
  }
  const word = line.slice(learnSetting.length + 1).trim();
  if (trueWords.includes(word)) {
    return true;
  }
  if (falseWords.includes(word)) {
    return false;
  }
  return defaultEnabled;
}

export function learnWriteArgv(enabled: boolean): string[] {
  return argvOf(learnWriteVerb, { key: learnSetting, value: enabled ? "true" : "false" });
}
