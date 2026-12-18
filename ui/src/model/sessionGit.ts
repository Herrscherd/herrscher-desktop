import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { type Reading, reading } from "./listing";
import { perform } from "./reviewActions";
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

export function loadSessionGit(name: string, language: Language): Promise<Reading<SessionGit>> {
  return reading(
    ["session", "git", `--name=${name}`, "--json"],
    language,
    parseSessionGit,
    "session git",
  );
}

export function commitAll(
  name: string,
  message: string,
  language: Language,
): Promise<Failure | null> {
  return perform(
    ["session", "commit", `--name=${name}`, `--message=${message}`, "--all"],
    language,
  );
}

export function pushBranch(name: string, language: Language): Promise<Failure | null> {
  return perform(["session", "push", `--name=${name}`], language);
}

export function discardFile(
  name: string,
  path: string,
  fingerprint: string,
  language: Language,
): Promise<Failure | null> {
  return perform(
    ["session", "revert", `--name=${name}`, `--path=${path}`, `--hash=${fingerprint}`],
    language,
  );
}

export function markPullRequestReady(name: string, language: Language): Promise<Failure | null> {
  return perform(["session", "pr", "ready", `--name=${name}`], language);
}
