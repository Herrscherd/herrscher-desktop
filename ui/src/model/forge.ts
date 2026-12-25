import { family, text as textParam } from "../verbs/declare";
import type { Session } from "./sessions";
import { decodeJson, isRow, text } from "./wire";

export interface ForgeIssue {
  number: number;
  title: string;
  branch: string;
  tasks: IssueTasks | null;
}

export interface IssueTasks {
  done: number;
  total: number;
}

export interface ForgePull {
  number: number;
  title: string;
  head: string;
  author: string;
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

function parseIssue(row: Row): ForgeIssue | null {
  if (typeof row.number !== "number") {
    return null;
  }
  return {
    number: row.number,
    title: text(row, "title"),
    branch: text(row, "branch"),
    tasks: tasksOf(row.tasks),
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
  return { number: row.number, title: text(row, "title"), head, author: text(row, "author") };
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

const issueReference = /#(\d+)/g;

export function issueNamedIn(prompt: string, issues: readonly ForgeIssue[]): ForgeIssue | null {
  const named = new Set([...prompt.matchAll(issueReference)].map((match) => Number(match[1])));
  return issues.find((issue) => issue.branch !== "" && named.has(issue.number)) ?? null;
}

const listParams = { json: true, params: { project: textParam(true), repo: textParam() } } as const;

export const forgeIssuesVerb = family("forge").read("issues", parseForgeIssues, listParams);

export const forgePullsVerb = family("forge").read("pulls", parseForgePulls, listParams);
