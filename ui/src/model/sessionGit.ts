import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { act, read } from "../verbs/call";
import { prReady, sessionCommit, sessionPush, sessionRevert } from "../verbs/catalog";
import { session } from "../verbs/families";
import type { Reading } from "./listing";
import { decodeJson, isRow, positiveNumber, type Row, text } from "./wire";

export interface SessionCommit {
  sha: string;
  subject: string;
}

export interface SessionGit {
  branch: string;
  base: string;
  pushed: boolean;
  ahead: number;
  unpushed: SessionCommit[];
}

function commitOf(row: unknown): SessionCommit | null {
  if (!isRow(row)) {
    return null;
  }
  const sha = text(row, "sha");
  return sha === "" ? null : { sha, subject: text(row, "subject") };
}

function commitsOf(row: Row): SessionCommit[] {
  const value = row.unpushed;
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    const commit = commitOf(item);
    return commit === null ? [] : [commit];
  });
}

export function parseSessionGit(json: string): SessionGit | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return {
    branch: text(decoded, "branch"),
    base: text(decoded, "base"),
    pushed: decoded.pushed === true,
    ahead: positiveNumber(decoded, "ahead"),
    unpushed: commitsOf(decoded),
  };
}

const sessionGitVerb = session.read("git", parseSessionGit, { json: true });

export function loadSessionGit(name: string, language: Language): Promise<Reading<SessionGit>> {
  return read(sessionGitVerb, { name }, language);
}

export function commitAll(
  name: string,
  message: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionCommit, { name, message, all: true }, language);
}

export function pushBranch(name: string, language: Language): Promise<Failure | null> {
  return act(sessionPush, { name }, language);
}

export function discardFile(
  name: string,
  path: string,
  fingerprint: string,
  language: Language,
): Promise<Failure | null> {
  return act(sessionRevert, { name, path, hash: fingerprint }, language);
}

export function markPullRequestReady(name: string, language: Language): Promise<Failure | null> {
  return act(prReady, { name }, language);
}
