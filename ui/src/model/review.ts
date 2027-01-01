import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { flag } from "../verbs/declare";
import { session } from "../verbs/families";
import type { Reading } from "./listing";
import { type LineNote, lineNotesOf, type PreReview, preReviewOf } from "./preReview";
import { type ReviewThread, threadsOf } from "./reviewThreads";
import type { SessionGit } from "./sessionGit";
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
  fingerprint: string | null;
}

export interface ReviewTotals {
  files: number;
  added: number;
  removed: number;
}

export interface ReviewChanges {
  base: string;
  head: string;
  headSha: string;
  files: ChangedFile[];
  totals: ReviewTotals;
  truncated: boolean;
  notes: LineNote[];
  threads: ReviewThread[];
  preReview: PreReview | null;
}

export type PatchLineKind = "added" | "removed" | "hunk" | "meta" | "context";

export interface PatchLine {
  kind: PatchLineKind;
  text: string;
  oldLine: number | null;
  newLine: number | null;
}

const fileStatuses: readonly FileStatus[] = ["added", "modified", "deleted", "renamed"];

function oneOf<T extends string>(known: readonly T[], value: unknown, fallback: T): T {
  return known.find((candidate) => candidate === value) ?? fallback;
}

function optionalText(row: Row, key: string): string | null {
  const value = text(row, key);
  return value === "" ? null : value;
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
    fingerprint: optionalText(row, "fingerprint"),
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
    headSha: text(decoded, "headSha"),
    files: decoded.files.flatMap((row) => {
      const file = isRow(row) ? changedFile(row) : null;
      return file === null ? [] : [file];
    }),
    totals,
    truncated: decoded.truncated === true,
    notes: lineNotesOf(decoded.notes),
    threads: threadsOf(decoded.threads),
    preReview: preReviewOf(decoded.preReview),
  };
}

const sessionChangesVerb = session.read("changes", parseChanges, {
  json: true,
  params: { summary: flag() },
});

export function loadChanges(name: string, language: Language): Promise<Reading<ReviewChanges>> {
  return read(sessionChangesVerb, { name }, language);
}

export function loadChangesSummary(
  name: string,
  language: Language,
): Promise<Reading<ReviewChanges>> {
  return read(sessionChangesVerb, { name, summary: true }, language);
}

export function firstChangedNewLine(lines: readonly PatchLine[]): number | null {
  const added = lines.find((line) => line.kind === "added");
  return added?.newLine ?? lines.find((line) => line.newLine !== null)?.newLine ?? null;
}

export function commentableLine(entered: string, lines: readonly PatchLine[]): number | null {
  const wanted = entered.trim();
  return lines.find((line) => String(line.newLine) === wanted)?.newLine ?? null;
}

const hunkHeader = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

interface HunkCursor {
  old: number;
  new: number;
}

export function patchLines(patch: string): PatchLine[] {
  const lines: PatchLine[] = [];
  let cursor: HunkCursor | null = null;
  for (const line of patch.replace(/\n$/, "").split("\n")) {
    const header = hunkHeader.exec(line);
    if (header !== null) {
      cursor = { old: Number(header[1]), new: Number(header[2]) };
      lines.push({ kind: "hunk", text: line, oldLine: null, newLine: null });
    } else if (cursor !== null) {
      lines.push(numberedLine(line, cursor));
    }
  }
  return lines;
}

export interface FolderGroup<T = ChangedFile> {
  folder: string;
  files: T[];
}

export function folderOf(path: string): string {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "" : path.slice(0, cut);
}

export function baseNameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function groupByFolder(files: ChangedFile[]): FolderGroup[] {
  const groups = new Map<string, ChangedFile[]>();
  for (const file of files) {
    const folder = folderOf(file.path);
    const members = groups.get(folder);
    if (members === undefined) {
      groups.set(folder, [file]);
    } else {
      members.push(file);
    }
  }
  return [...groups].map(([folder, members]) => ({ folder, files: members }));
}

function numberedLine(line: string, cursor: HunkCursor): PatchLine {
  if (line.startsWith("+")) {
    return { kind: "added", text: line, oldLine: null, newLine: cursor.new++ };
  }
  if (line.startsWith("-")) {
    return { kind: "removed", text: line, oldLine: cursor.old++, newLine: null };
  }
  if (line.startsWith("\\")) {
    return { kind: "meta", text: line, oldLine: null, newLine: null };
  }
  const context: PatchLine = {
    kind: "context",
    text: line,
    oldLine: cursor.old,
    newLine: cursor.new,
  };
  cursor.old++;
  cursor.new++;
  return context;
}

export function filterFiles(files: ChangedFile[], query: string): ChangedFile[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return files;
  }
  return files.filter(
    (file) =>
      file.path.toLowerCase().includes(needle) ||
      (file.oldPath ?? "").toLowerCase().includes(needle),
  );
}

export interface FileRow {
  file: ChangedFile;
  index: number;
}

export function visibleFolderRows(files: ChangedFile[], query: string): FolderGroup<FileRow>[] {
  let position = 0;
  return groupByFolder(files).flatMap(({ folder, files: members }) => {
    const matches = filterFiles(members, query);
    if (matches.length === 0) {
      return [];
    }
    return [
      {
        folder,
        files: matches.map((file) => ({ file, index: position++ })),
      },
    ];
  });
}

export function selectedFile(files: ChangedFile[], path: string | null): ChangedFile | null {
  return files.find((file) => file.path === path) ?? files[0] ?? null;
}

export function readoutBranch(git: Pick<SessionGit, "branch"> | null, head: string): string {
  return git?.branch ?? head;
}

export function fileCountKey(files: number): "review.fileOne" | "review.fileCount" {
  return files === 1 ? "review.fileOne" : "review.fileCount";
}

export function commentCountKey(comments: number): "review.commentOne" | "review.commentCount" {
  return comments === 1 ? "review.commentOne" : "review.commentCount";
}

export interface SplitRow {
  left: PatchLine | null;
  right: PatchLine | null;
}

export type SplitItem = { kind: "full"; line: PatchLine } | ({ kind: "pair" } & SplitRow);

export function splitLines(lines: PatchLine[]): SplitItem[] {
  const items: SplitItem[] = [];
  let removed: PatchLine[] = [];
  let added: PatchLine[] = [];
  const flush = () => {
    const height = Math.max(removed.length, added.length);
    for (let index = 0; index < height; index++) {
      items.push({ kind: "pair", left: removed[index] ?? null, right: added[index] ?? null });
    }
    removed = [];
    added = [];
  };
  for (const line of lines) {
    if (line.kind === "removed") {
      removed.push(line);
    } else if (line.kind === "added") {
      added.push(line);
    } else {
      flush();
      if (line.kind === "context") {
        items.push({ kind: "pair", left: line, right: line });
      } else {
        items.push({ kind: "full", line });
      }
    }
  }
  flush();
  return items;
}

export type FoldItem = { kind: "line"; line: PatchLine } | { kind: "fold"; count: number };

const foldContextLines = 3;

export function foldUnchanged(lines: PatchLine[], keep = foldContextLines): FoldItem[] {
  const changed = lines.map(
    (line) => line.kind === "added" || line.kind === "removed" || line.kind === "hunk",
  );
  const near = lines.map((_, index) => {
    for (let offset = -keep; offset <= keep; offset++) {
      if (changed[index + offset] === true) {
        return true;
      }
    }
    return false;
  });
  const items: FoldItem[] = [];
  let hidden = 0;
  lines.forEach((line, index) => {
    if (near[index] || line.kind !== "context") {
      if (hidden > 0) {
        items.push({ kind: "fold", count: hidden });
        hidden = 0;
      }
      items.push({ kind: "line", line });
    } else {
      hidden++;
    }
  });
  if (hidden > 0) {
    items.push({ kind: "fold", count: hidden });
  }
  return items;
}

export function renderedNewLines(lines: PatchLine[], folded: boolean, split: boolean): Set<number> {
  const shown = split
    ? lines.filter((line) => line.kind === "added" || line.kind === "context")
    : visibleLines(lines, folded);
  return new Set(shown.flatMap((line) => (line.newLine === null ? [] : [line.newLine])));
}

function visibleLines(lines: PatchLine[], folded: boolean): PatchLine[] {
  if (!folded) {
    return lines;
  }
  return foldUnchanged(lines).flatMap((item) => (item.kind === "line" ? [item.line] : []));
}

const fileStatusTones = {
  added: "sage",
  modified: "warn",
  deleted: "ci-failed",
  renamed: "info",
  unknown: "di",
} as const satisfies Record<FileStatus, string>;

export function fileStatusTone(status: FileStatus): (typeof fileStatusTones)[FileStatus] {
  return fileStatusTones[status];
}

export function fileStatusLetter(status: FileStatus): string {
  switch (status) {
    case "added":
      return "A";
    case "modified":
      return "M";
    case "deleted":
      return "D";
    case "renamed":
      return "R";
    case "unknown":
      return "?";
  }
}
