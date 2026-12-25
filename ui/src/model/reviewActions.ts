import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import { prOpen, prReply, prResolve, sessionSend } from "../verbs/catalog";
import { sessionPr } from "../verbs/families";
import { attachmentsParam, type StagedFile } from "./attachments.svelte";
import type { Reading } from "./listing";
import { type PullRequestCheck, parseChecks } from "./pr";

export const checksVerb = sessionPr.read("checks", (json) => parseChecks(json) ?? null, {
  json: true,
});

export function loadChecks(name: string, language: Language): Promise<Reading<PullRequestCheck[]>> {
  return read(checksVerb, { name }, language);
}

export function replyToThread(
  name: string,
  threadId: string,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return act(prReply, { name, thread: threadId, body }, language);
}

export function resolveThread(
  name: string,
  threadId: string,
  language: Language,
): Promise<Failure | null> {
  return act(prResolve, { name, thread: threadId }, language);
}

export function openPullRequest(
  name: string,
  title: string,
  language: Language,
): Promise<Failure | null> {
  return act(prOpen, { name, title }, language);
}

export function sendToAgent(
  name: string,
  text: string,
  language: Language,
  attached: readonly StagedFile[] = [],
): Promise<Failure | null> {
  return act(sessionSend, { name, text, attachments: attachmentsParam(attached) }, language);
}
