import {
  SessionPullRequestChecksValues,
  SessionPullRequestStateValues,
} from "../protocol/constants";
import { family, text as textParam } from "../verbs/declare";
import { type ChecksState, knownValue, type PullRequestState } from "./pr";
import type { Session } from "./sessions";
import { decodeJson, isRow, text } from "./wire";

export type IssueState = "open" | "closed";

interface ForgeItem {
  number: number;
  title: string;
  updatedAt?: number | undefined;
  assignedToYou?: boolean | undefined;
  sentInFull?: boolean | undefined;
}

export interface ForgeIssue extends ForgeItem {
  branch: string;
  tasks: IssueTasks | null;
  state?: IssueState | undefined;
}

export interface IssueTasks {
  done: number;
  total: number;
}

export interface ForgePull extends ForgeItem {
  head: string;
  author: string;
  state?: PullRequestState | undefined;
  draft?: boolean | undefined;
  checks?: ChecksState | undefined;
}

type Row = Record<string, unknown>;

function parseRows<T>(json: string, key: string, parse: (row: Row) => T | null): T[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded[key])) {
    return null;
  }
  const parsed: T[] = [];
  for (const row of decoded[key]) {
    const item = isRow(row) ? parse(row) : null;
    if (item === null) {
      return null;
    }
    parsed.push(item);
  }
  return parsed;
}

function itemOf(row: Row, number: number): ForgeItem {
  const updatedAt = Date.parse(text(row, "updatedAt"));
  return {
    number,
    title: text(row, "title"),
    updatedAt: Number.isNaN(updatedAt) ? undefined : updatedAt,
    assignedToYou: row.assignedToYou === true || undefined,
    sentInFull: row.sentInFull === true || undefined,
  };
}

const issueStates = ["open", "closed"] as const;

function parseIssue(row: Row): ForgeIssue | null {
  if (typeof row.number !== "number") {
    return null;
  }
  return {
    ...itemOf(row, row.number),
    branch: text(row, "branch"),
    tasks: tasksOf(row.tasks),
    state: knownValue(issueStates, text(row, "state")) ?? undefined,
  };
}

function tasksOf(value: unknown): IssueTasks | null {
  return isRow(value) && typeof value.done === "number" && typeof value.total === "number"
    ? { done: value.done, total: value.total }
    : null;
}

function parsePull(row: Row): ForgePull | null {
  const head = text(row, "head");
  if (typeof row.number !== "number" || head === "") {
    return null;
  }
  return {
    ...itemOf(row, row.number),
    head,
    author: text(row, "author"),
    state: knownValue(SessionPullRequestStateValues, text(row, "state")) ?? undefined,
    draft: row.draft === true || undefined,
    checks: knownValue(SessionPullRequestChecksValues, text(row, "checks")) ?? undefined,
  };
}

export function parseForgeIssues(json: string): ForgeIssue[] | null {
  return parseRows(json, "issues", parseIssue);
}

export function parseForgePulls(json: string): ForgePull[] | null {
  return parseRows(json, "pullRequests", parsePull);
}

export function issueSession(
  issue: ForgeIssue,
  project: string,
  sessions: readonly Session[],
): Session | null {
  return (
    sessions.find(
      (session) =>
        session.project === project &&
        session.status !== "archived" &&
        session.pullRequest === null &&
        session.issue?.number === issue.number,
    ) ?? null
  );
}

export function isOpenItem(item: { state?: PullRequestState | undefined }): boolean {
  return item.state === undefined || item.state === "open";
}

const issueReference = /#(\d+)/g;

export function issueNamedIn(prompt: string, issues: readonly ForgeIssue[]): ForgeIssue | null {
  const named = new Set([...prompt.matchAll(issueReference)].map((match) => Number(match[1])));
  return issues.find((issue) => issue.branch !== "" && named.has(issue.number)) ?? null;
}

const listParams = { json: true, params: { project: textParam(true), repo: textParam() } } as const;

export const forgeIssuesVerb = family("forge").read("issues", parseForgeIssues, listParams);

export const forgePullsVerb = family("forge").read("pulls", parseForgePulls, listParams);
