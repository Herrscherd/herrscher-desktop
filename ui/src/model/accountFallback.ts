import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Reading, readingOutcome } from "./listing";
import { failureOf } from "./reviewActions";

export const accountFallbackKey = "accounts.fallback";

export function fallbackReadArgv(): string[] {
  return ["config", "get", `--key=${accountFallbackKey}`];
}

export function fallbackWriteArgv(fallback: boolean): string[] {
  return ["config", "set", `--key=${accountFallbackKey}`, `--value=${fallback ? "true" : "false"}`];
}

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
  const outcome = unsetReadsAsOff(await runCommand(fallbackReadArgv(), language));
  return readingOutcome(outcome, parseAccountFallback, accountFallbackKey);
}

export async function setAccountFallback(
  fallback: boolean,
  language: Language,
): Promise<Failure | null> {
  return failureOf(await runCommand(fallbackWriteArgv(fallback), language));
}
