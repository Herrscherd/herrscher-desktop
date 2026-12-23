import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import { text as textParam } from "../verbs/declare";
import { session, sessionPr } from "../verbs/families";
import type { Reading } from "./listing";
import { type PullRequestCheck, parseChecks } from "./pr";

const checksVerb = sessionPr.read("checks", (json) => parseChecks(json) ?? null, { json: true });

const replyVerb = sessionPr.act("reply", {
  params: { thread: textParam(true), body: textParam(true) },
});

const resolveVerb = sessionPr.act("resolve", { params: { thread: textParam(true) } });

const openVerb = sessionPr.act("open", { params: { title: textParam(true) } });

const sendVerb = session.act("send", { params: { text: textParam(true) } });

export function loadChecks(name: string, language: Language): Promise<Reading<PullRequestCheck[]>> {
  return read(checksVerb, { name }, language);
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
  return act(replyVerb, { name, thread: threadId, body }, language);
}

export function resolveThread(
  name: string,
  threadId: string,
  language: Language,
): Promise<Failure | null> {
  return act(resolveVerb, { name, thread: threadId }, language);
}

export function openPullRequest(
  name: string,
  title: string,
  language: Language,
): Promise<Failure | null> {
  return act(openVerb, { name, title }, language);
}

export function sendToAgent(
  name: string,
  text: string,
  language: Language,
): Promise<Failure | null> {
  return act(sendVerb, { name, text }, language);
}
