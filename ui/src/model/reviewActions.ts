import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import {
  prApprove,
  prCommentLine,
  prMerge,
  prOpen,
  prReply,
  prRequestChanges,
  prResolve,
  prReview,
  sessionCommentAdd,
  sessionCommentReply,
  sessionCommentResolve,
  sessionSend,
} from "../verbs/catalog";
import { number as numberParam, text as textParam } from "../verbs/declare";
import { sessionPr } from "../verbs/families";
import type { Reading } from "./listing";
import { type PullRequestCheck, parseChecks } from "./pr";
import { attachmentsParam, type StagedFile } from "./stagedCopies";
import { decodeJson, isRow, positiveNumber, text } from "./wire";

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

export function commentLine(
  name: string,
  path: string,
  line: number,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return act(prCommentLine, { name, path, line, body }, language);
}

export function commentSessionLine(
  name: string,
  path: string,
  line: number,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionCommentAdd, { name, path, line, body }, language);
}

export function resolveThread(
  name: string,
  threadId: string,
  language: Language,
): Promise<Failure | null> {
  return act(prResolve, { name, thread: threadId }, language);
}

export function replyToLocalThread(
  name: string,
  commentId: string,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionCommentReply, { name, comment: commentId, body }, language);
}

export function resolveLocalThread(
  name: string,
  commentId: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionCommentResolve, { name, comment: commentId }, language);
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

export function approvePullRequest(
  name: string,
  headSha: string,
  language: Language,
): Promise<Failure | null> {
  return act(prApprove, { name, confirm: headSha }, language);
}

export function requestChanges(
  name: string,
  headSha: string,
  body: string,
  language: Language,
): Promise<Failure | null> {
  return act(prRequestChanges, { name, confirm: headSha, body }, language);
}

export function requestAgentReview(
  name: string,
  agent: string,
  language: Language,
): Promise<Failure | null> {
  return act(prReview, { name, agent }, language);
}

export function mergePullRequest(
  name: string,
  headSha: string,
  language: Language,
): Promise<Failure | null> {
  return act(prMerge, { name, confirm: headSha }, language);
}

export interface FilePlace {
  session: string;
  path: string;
  line: number;
}

export function parseFilePlace(json: string): FilePlace | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const session = text(decoded, "session");
  const path = text(decoded, "path");
  return session === "" || path === ""
    ? null
    : { session, path, line: positiveNumber(decoded, "line") };
}

const prFileVerb = sessionPr.read("file", parseFilePlace, {
  params: { path: textParam(true), line: numberParam() },
  json: true,
});

export function loadFilePlace(
  name: string,
  path: string,
  line: number | null,
  language: Language,
): Promise<Reading<FilePlace>> {
  return read(prFileVerb, line === null ? { name, path } : { name, path, line }, language);
}
