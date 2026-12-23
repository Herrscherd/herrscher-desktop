import type { CommandOutcome, Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, reply } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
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

export const noSuchKeyReason = "config: no such key";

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
    await reply(accountFallbackReadVerb, { key: accountFallbackKey }, language),
  );
  return readingOutcome(outcome, parseAccountFallback, accountFallbackKey);
}

export async function setAccountFallback(
  fallback: boolean,
  language: Language,
): Promise<Failure | null> {
  return act(
    accountFallbackWriteVerb,
    { key: accountFallbackKey, value: fallback ? "true" : "false" },
    language,
  );
}

export const accountFallbackReadVerb = family("config").read("get", parseAccountFallback, {
  params: { key: textParam() },
});

export const accountFallbackWriteVerb = family("config").act("set", {
  params: { key: textParam(true), value: textParam(true) },
});
