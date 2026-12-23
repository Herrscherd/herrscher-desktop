import type { CommandOutcome, Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, reply } from "../verbs/call";
import { envGet, envSet } from "../verbs/catalog";
import { type Reading, readingOutcome } from "./listing";

export const learnSetting = "TERMINAL_LEARN";

const defaultEnabled = true;
const trueWords: readonly string[] = ["1", "t", "T", "TRUE", "true", "True"];
const falseWords: readonly string[] = ["0", "f", "F", "FALSE", "false", "False"];

const unsetReasons: readonly string[] = [
  "le fichier de réglages ne règle pas cette variable",
  "the settings file does not set this variable",
];

export function learnReadingOutcome(outcome: CommandOutcome): Reading<boolean> {
  if (
    outcome.ok &&
    outcome.reply.kind === "refused" &&
    unsetReasons.includes(outcome.reply.reason.trim())
  ) {
    return { ok: true, value: defaultEnabled };
  }
  return readingOutcome(outcome, parseLearnSetting, "env get");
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

export async function loadLearnSetting(language: Language): Promise<Reading<boolean>> {
  return learnReadingOutcome(await reply(envGet, { key: learnSetting }, language));
}

export function setLearnSetting(enabled: boolean, language: Language): Promise<Failure | null> {
  return act(envSet, { key: learnSetting, value: enabled ? "true" : "false" }, language);
}
