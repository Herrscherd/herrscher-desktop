import type { MessageKey } from "../i18n";
import { decodeJson, isRow, text, textList } from "./wire";

export interface WorktreeRow {
  path: string;
  repo: string;
  session: string | null;
  missing: boolean;
  broken: boolean;
  branch: string;
  base: string;
  head: string;
  dirty: boolean;
  merged: boolean | null;
}

export type WorktreeState = "missing" | "broken" | "dirty" | "contained" | "clean";

export interface BranchList {
  project: string;
  current: string;
  default: string;
  checkedOut: string[];
}

export interface BranchOption {
  name: string;
  current: boolean;
  isDefault: boolean;
  checkedOut: boolean;
}

export function parseWorktreeList(json: string): WorktreeRow[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.worktrees)) {
    return null;
  }
  const worktrees: WorktreeRow[] = [];
  for (const row of decoded.worktrees) {
    if (!isRow(row)) {
      return null;
    }
    const path = text(row, "path");
    if (path === "") {
      return null;
    }
    worktrees.push({
      path,
      repo: text(row, "repo"),
      session: nullableText(row.session),
      missing: row.missing === true,
      broken: row.broken === true,
      branch: text(row, "branch"),
      base: text(row, "base"),
      head: text(row, "head"),
      dirty: row.dirty === true,
      merged: typeof row.merged === "boolean" ? row.merged : null,
    });
  }
  return worktrees;
}

export function parseBranches(json: string): BranchList | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return {
    project: text(decoded, "project"),
    current: text(decoded, "current"),
    default: text(decoded, "default"),
    checkedOut: textList(decoded, "checkedOut"),
  };
}

export function worktreeState(row: WorktreeRow): WorktreeState {
  if (row.missing) {
    return "missing";
  }
  if (row.broken) {
    return "broken";
  }
  if (row.dirty) {
    return "dirty";
  }
  if (row.merged === true) {
    return "contained";
  }
  return "clean";
}

export function branchOptions(list: BranchList): BranchOption[] {
  const names = [list.current, list.default, ...list.checkedOut].filter((name) => name !== "");
  return [...new Set(names)].map((name) => ({
    name,
    current: name === list.current,
    isDefault: name === list.default,
    checkedOut: list.checkedOut.includes(name),
  }));
}

export interface BranchSummary {
  count: number;
  inWorktree: number;
}

export function summarizeBranches(lists: readonly BranchList[]): BranchSummary {
  return {
    count: lists.reduce((total, list) => total + branchOptions(list).length, 0),
    inWorktree: lists.reduce((total, list) => total + list.checkedOut.length, 0),
  };
}

export function branchProject(repo: string): string {
  return (
    repo
      .split("/")
      .filter((segment) => segment !== "")
      .at(-1) ?? ""
  );
}

export function branchProjects(rows: readonly WorktreeRow[]): string[] {
  return [...new Set(rows.map((row) => branchProject(row.repo)))].filter(
    (project) => project !== "",
  );
}

export type WorktreeFilter = "all" | "used" | "merged";

export interface WorktreeRepo {
  repo: string;
  rows: WorktreeRow[];
}

export function worktreeMatches(row: WorktreeRow, filter: WorktreeFilter): boolean {
  if (filter === "used") {
    return row.session !== null;
  }
  if (filter === "merged") {
    return row.merged === true;
  }
  return true;
}

export function worktreeKey(row: WorktreeRow): string {
  return JSON.stringify([row.path, row.session]);
}

export function groupByRepo(rows: readonly WorktreeRow[]): WorktreeRepo[] {
  const groups = new Map<string, WorktreeRow[]>();
  for (const row of rows) {
    groups.set(row.repo, [...(groups.get(row.repo) ?? []), row]);
  }
  return [...groups].map(([repo, repoRows]) => ({ repo, rows: repoRows }));
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

const sessionsDirectory = ".herrscher-sessions";

export function worktreeRemoveArgv(row: WorktreeRow, force: boolean): string[] | null {
  const segments = row.path.split("/");
  const name = segments.at(-1) ?? "";
  const instance = segments.at(-2) ?? "";
  if (name === "" || instance === "" || segments.at(-3) !== sessionsDirectory) {
    return null;
  }
  const argv = [
    "worktree",
    "remove",
    `--repo=${row.repo}`,
    `--name=${name}`,
    `--instance=${instance}`,
  ];
  return force ? [...argv, "--force"] : argv;
}

export function worktreeResumeArgv(row: WorktreeRow): string[] | null {
  return row.session === null ? null : ["session", "resume", `--name=${row.session}`];
}

export function cleanupKey(count: number): MessageKey {
  return count === 1 ? "worktrees.cleanup.one" : "worktrees.cleanup.many";
}

export function mergedWorktrees(rows: readonly WorktreeRow[]): WorktreeRow[] {
  return rows.filter((row) => row.merged === true && worktreeRemoveArgv(row, false) !== null);
}
