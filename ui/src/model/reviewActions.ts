import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import { prChecks, prOpen, prReply, prResolve, sessionSend } from "../verbs/catalog";
import type { Reading } from "./listing";
import { type PullRequestCheck, parseChecks } from "./pr";

export function loadChecks(name: string, language: Language): Promise<Reading<PullRequestCheck[]>> {
  return read(prChecks, { name }, language, (json) => parseChecks(json) ?? null);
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
): Promise<Failure | null> {
  return act(sessionSend, { name, text }, language);
}
