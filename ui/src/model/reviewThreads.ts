import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { sessionPr } from "../verbs/families";
import { axisOf, type ReviewAxis } from "./agentReview";
import type { Reading } from "./listing";
import { lineOf } from "./preReview";
import { decodeJson, isRow, type Row, text } from "./wire";

export interface ThreadComment {
  author: string;
  body: string;
  createdAt: string;
  byReviewer: boolean;
  mine: boolean;
}

export interface Anchored {
  path: string;
  line: number | null;
}

export interface ReviewThread extends Anchored {
  id: string;
  resolved: boolean;
  axis: ReviewAxis | null;
  comments: ThreadComment[];
}

function commentOf(row: Row): ThreadComment {
  return {
    author: text(row, "author"),
    body: text(row, "body"),
    createdAt: text(row, "createdAt"),
    byReviewer: row.reviewer === true,
    mine: row.mine === true,
  };
}

function threadOf(row: Row): ReviewThread | null {
  const id = text(row, "id");
  const path = text(row, "path");
  if (id === "" || path === "" || !Array.isArray(row.comments)) {
    return null;
  }
  return {
    id,
    path,
    line: lineOf(row),
    resolved: row.resolved === true,
    axis: axisOf(row.axis),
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

const prCommentsVerb = sessionPr.read("comments", parseThreads, { json: true });

export function loadThreads(name: string, language: Language): Promise<Reading<ReviewThread[]>> {
  return read(prCommentsVerb, { name }, language);
}

export function threadPlace(thread: ReviewThread): string {
  return thread.line === null ? thread.path : `${thread.path}:${thread.line}`;
}

export function anchoredAt<T extends Anchored>(
  anchored: readonly T[],
  path: string,
  newLine: number | null,
): T[] {
  if (newLine === null) {
    return [];
  }
  return anchored.filter((item) => item.path === path && item.line === newLine);
}

export function openThreadCount(threads: ReviewThread[]): number {
  return threads.filter((thread) => !thread.resolved).length;
}

export function messageCount(threads: ReviewThread[]): number {
  return threads.reduce((total, thread) => total + thread.comments.length, 0);
}

export function threadCountByPath(threads: ReviewThread[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const thread of threads) {
    counts.set(thread.path, (counts.get(thread.path) ?? 0) + 1);
  }
  return counts;
}

export function anchoredToFile<T extends Anchored>(
  anchored: readonly T[],
  path: string,
  diffNewLines: ReadonlySet<number>,
): T[] {
  return anchored.filter(
    (item) => item.path === path && (item.line === null || !diffNewLines.has(item.line)),
  );
}
