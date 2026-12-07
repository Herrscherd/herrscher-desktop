import type { Language } from "../i18n";
import { type Reading, reading } from "./listing";
import { decodeJson, isRow, positiveNumber, type Row, text } from "./wire";

export type FileStatus = "added" | "modified" | "deleted" | "renamed" | "unknown";

export interface ChangedFile {
  path: string;
  oldPath: string | null;
  status: FileStatus;
  binary: boolean;
  added: number;
  removed: number;
  patch: string;
  truncated: boolean;
}

export interface ReviewTotals {
  files: number;
  added: number;
  removed: number;
}

export interface ReviewChanges {
  base: string;
  head: string;
  files: ChangedFile[];
  totals: ReviewTotals;
  truncated: boolean;
}

export type PatchLineKind = "added" | "removed" | "hunk" | "meta" | "context";

export interface PatchLine {
  kind: PatchLineKind;
  text: string;
}

const fileStatuses: readonly FileStatus[] = ["added", "modified", "deleted", "renamed"];

function oneOf<T extends string>(known: readonly T[], value: unknown, fallback: T): T {
  return known.find((candidate) => candidate === value) ?? fallback;
}

function changedFile(row: Row): ChangedFile | null {
  const path = text(row, "path");
  if (path === "") {
    return null;
  }
  const status = oneOf<FileStatus>(fileStatuses, row.status, "unknown");
  const oldPath = text(row, "oldPath");
  return {
    path,
    oldPath: status === "renamed" && oldPath !== "" ? oldPath : null,
    status,
    binary: row.binary === true,
    added: positiveNumber(row, "added"),
    removed: positiveNumber(row, "removed"),
    patch: text(row, "patch"),
    truncated: row.truncated === true,
  };
}

function totalsOf(row: unknown): ReviewTotals | null {
  if (!isRow(row)) {
    return null;
  }
  return {
    files: positiveNumber(row, "files"),
    added: positiveNumber(row, "added"),
    removed: positiveNumber(row, "removed"),
  };
}

export function parseChanges(json: string): ReviewChanges | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.files)) {
    return null;
  }
  const totals = totalsOf(decoded.totals);
  if (totals === null) {
    return null;
  }
  return {
    base: text(decoded, "base"),
    head: text(decoded, "head"),
    files: decoded.files.flatMap((row) => {
      const file = isRow(row) ? changedFile(row) : null;
      return file === null ? [] : [file];
    }),
    totals,
    truncated: decoded.truncated === true,
  };
}

export function loadChanges(name: string, language: Language): Promise<Reading<ReviewChanges>> {
  return reading(
    ["session", "changes", `--name=${name}`, "--json"],
    language,
    parseChanges,
    "session changes",
  );
}

export function patchLines(patch: string): PatchLine[] {
  if (patch === "") {
    return [];
  }
  let inHunk = false;
  return patch.split("\n").map((line) => {
    if (line.startsWith("@@")) {
      inHunk = true;
      return { kind: "hunk", text: line };
    }
    return { kind: inHunk ? contentKind(line) : "meta", text: line };
  });
}

function contentKind(line: string): PatchLineKind {
  if (line.startsWith("+")) {
    return "added";
  }
  if (line.startsWith("-")) {
    return "removed";
  }
  return "context";
}

export function selectedFile(files: ChangedFile[], path: string | null): ChangedFile | null {
  return files.find((file) => file.path === path) ?? files[0] ?? null;
}

export function shortHead(head: string): string {
  return head.slice(0, 7);
}

export function fileCountKey(files: number): "review.fileOne" | "review.fileCount" {
  return files === 1 ? "review.fileOne" : "review.fileCount";
}
