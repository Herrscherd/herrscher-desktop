import type { CommandOutcome, Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, reply } from "../verbs/call";
import { configSet } from "../verbs/catalog";
import { configGetVerb, noSuchKeyReason } from "./configValues";
import { type Reading, readingOutcome } from "./listing";

export const accountFallbackKey = "accounts.fallback";

export function parseAccountFallback(text: string): boolean | null {
  const word = text.trim();
  if (word === "true") {
    return true;
  }
  if (word === "false" || word === "null") {
    return false;
  }
  return null;
}

function unsetReadsAsOff(outcome: CommandOutcome): CommandOutcome {
  if (
    outcome.ok &&
    outcome.reply.kind === "refused" &&
    outcome.reply.reason.startsWith(noSuchKeyReason)
  ) {
    return { ok: true, reply: { kind: "done", text: "false", notice: null, output: null } };
  }
  return outcome;
}

export async function loadAccountFallback(language: Language): Promise<Reading<boolean>> {
  const outcome = unsetReadsAsOff(
    await reply(configGetVerb, { key: accountFallbackKey }, language),
  );
  return readingOutcome(outcome, parseAccountFallback, accountFallbackKey);
}

export async function setAccountFallback(
  fallback: boolean,
  language: Language,
): Promise<Failure | null> {
  return act(configSet, { key: accountFallbackKey, value: fallback ? "true" : "false" }, language);
}
