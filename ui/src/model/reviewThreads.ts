import type { Language } from "../i18n";
import { type Reading, reading } from "./listing";
import { decodeJson, isRow, type Row, text } from "./wire";

export interface ThreadComment {
  author: string;
  body: string;
  createdAt: string;
}

export interface ReviewThread {
  id: string;
  path: string;
  line: number | null;
  resolved: boolean;
  comments: ThreadComment[];
}

function commentOf(row: Row): ThreadComment {
  return {
    author: text(row, "author"),
    body: text(row, "body"),
    createdAt: text(row, "createdAt"),
  };
}

function threadOf(row: Row): ReviewThread | null {
  const id = text(row, "id");
  const path = text(row, "path");
  if (id === "" || path === "" || !Array.isArray(row.comments)) {
    return null;
  }
  const line =
    typeof row.line === "number" && Number.isInteger(row.line) && row.line > 0 ? row.line : null;
  return {
    id,
    path,
    line,
    resolved: row.resolved === true,
    comments: row.comments.flatMap((comment) => (isRow(comment) ? [commentOf(comment)] : [])),
  };
}

export function parseThreads(json: string): ReviewThread[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.flatMap((row) => {
    const thread = isRow(row) ? threadOf(row) : null;
    return thread === null ? [] : [thread];
  });
}

export function loadThreads(name: string, language: Language): Promise<Reading<ReviewThread[]>> {
  return reading(
    ["session", "pr", "comments", `--name=${name}`, "--json"],
    language,
    parseThreads,
    "session pr comments",
  );
}

export function threadPlace(thread: ReviewThread): string {
  return thread.line === null ? thread.path : `${thread.path}:${thread.line}`;
}

export function fixRequestText(prompt: string, thread: ReviewThread): string {
  return [prompt, `- ${threadPlace(thread)} : ${thread.comments[0]?.body ?? ""}`].join("\n");
}

export function threadsAt(
  threads: ReviewThread[],
  path: string,
  newLine: number | null,
): ReviewThread[] {
  if (newLine === null) {
    return [];
  }
  return threads.filter((thread) => thread.path === path && thread.line === newLine);
}

export function openThreadCount(threads: ReviewThread[]): number {
  return threads.filter((thread) => !thread.resolved).length;
}

export function threadCountByPath(threads: ReviewThread[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const thread of threads) {
    counts.set(thread.path, (counts.get(thread.path) ?? 0) + 1);
  }
  return counts;
}

export function fileLevelThreads(
  threads: ReviewThread[],
  path: string,
  diffNewLines: ReadonlySet<number>,
): ReviewThread[] {
  return threads.filter(
    (thread) => thread.path === path && (thread.line === null || !diffNewLines.has(thread.line)),
  );
}
