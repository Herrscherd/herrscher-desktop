import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Reading, reading } from "./listing";
import { type PullRequestCheck, parseChecks } from "./pr";

export function loadChecks(name: string, language: Language): Promise<Reading<PullRequestCheck[]>> {
  return reading(
    ["session", "pr", "checks", `--name=${name}`, "--json"],
    language,
    (json) => parseChecks(json) ?? null,
    "session pr checks",
  );
}

export function failureOf(outcome: CommandOutcome): Failure | null {
  if (!outcome.ok) {
    return outcome.failure;
  }
  if (outcome.reply.kind === "refused") {
    return { code: "command_refused", detail: outcome.reply.reason };
  }
  return null;
}

export async function perform(argv: string[], language: Language): Promise<Failure | null> {
  return failureOf(await runCommand(argv, language));
}

export function replyToThread(
  name: string,
  threadId: string,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return perform(
    ["session", "pr", "reply", `--name=${name}`, `--thread=${threadId}`, `--body=${body}`],
    language,
  );
}

export function resolveThread(
  name: string,
  threadId: string,
  language: Language,
): Promise<Failure | null> {
  return perform(["session", "pr", "resolve", `--name=${name}`, `--thread=${threadId}`], language);
}

export function openPullRequest(
  name: string,
  title: string,
  language: Language,
): Promise<Failure | null> {
  return perform(["session", "pr", "open", `--name=${name}`, `--title=${title}`], language);
}

export function sendToAgent(
  name: string,
  text: string,
  language: Language,
): Promise<Failure | null> {
  return perform(["session", "send", `--name=${name}`, `--text=${text}`], language);
}
