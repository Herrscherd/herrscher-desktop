import type { MessageKey } from "../i18n";
import { callOf, type VerbCall } from "../verbs/call";
import { sessionResume, worktreeDelete, worktreeDeleteBranch } from "../verbs/catalog";
import { family, text as textParam } from "../verbs/declare";
import type { Session } from "./sessions";
import { decodeJson, instant, isRow, text, textList } from "./wire";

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
  size: number | null;
  freeSince: number | null;
}

export type WorktreeState = "missing" | "broken" | "dirty" | "contained" | "clean";

export interface LocalBranch {
  name: string;
  lastCommit: number;
  checkedOut: boolean;
  ahead: number | null;
  behind: number | null;
  merged: boolean | null;
}

export interface BranchList {
  project: string;
  repo: string;
  current: string;
  default: string;
  checkedOut: string[];
  local: LocalBranch[];
  acceptsBranchName?: true | undefined;
  fetchedAt?: number | undefined;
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
      size: nullableCount(row.size),
      freeSince: nullableCount(row.freeSince),
    });
  }
  return worktrees;
}

export function parseBranches(json: string): BranchList | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const local = Array.isArray(decoded.local) ? decoded.local.map(parseLocalBranch) : [];
  if (local.some((branch) => branch === null)) {
    return null;
  }
  return {
    project: text(decoded, "project"),
    repo: text(decoded, "repo"),
    current: text(decoded, "current"),
    default: text(decoded, "default"),
    checkedOut: textList(decoded, "checkedOut"),
    local: local.filter((branch): branch is LocalBranch => branch !== null),
    acceptsBranchName: decoded.acceptsBranchName === true ? true : undefined,
    fetchedAt: instant(decoded, "fetchedAt") ?? undefined,
  };
}

function parseLocalBranch(value: unknown): LocalBranch | null {
  if (!isRow(value)) {
    return null;
  }
  const name = text(value, "name");
  if (name === "") {
    return null;
  }
  return {
    name,
    lastCommit: typeof value.lastCommit === "number" ? value.lastCommit : 0,
    checkedOut: value.checkedOut === true,
    ahead: nullableCount(value.ahead),
    behind: nullableCount(value.behind),
    merged: typeof value.merged === "boolean" ? value.merged : null,
  };
}

function nullableCount(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

export function worktreeDeleteBranchCall(list: BranchList, branch: LocalBranch): VerbCall | null {
  if (branch.checkedOut || branch.merged !== true || list.repo === "") {
    return null;
  }
  return callOf(worktreeDeleteBranch, {
    project: list.project,
    repo: list.repo,
    branch: branch.name,
  });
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

export function branchOptions(
  list: Pick<BranchList, "current" | "default" | "checkedOut">,
): BranchOption[] {
  const names = [list.current, list.default, ...list.checkedOut].filter((name) => name !== "");
  return [...new Set(names)].map((name) => ({
    name,
    current: name === list.current,
    isDefault: name === list.default,
    checkedOut: list.checkedOut.includes(name),
  }));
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

export function withoutRemote(branch: string, list: BranchList): string {
  const isLocal = list.local.some(({ name }) => name === branch);
  return isLocal ? branch : branch.slice(branch.indexOf("/") + 1);
}

export function worktreeTarget(row: WorktreeRow): string {
  return row.branch === "" ? row.path : row.branch;
}

export function repoShortName(repo: string): string {
  const segments = repo.split("/").filter((segment) => segment !== "");
  return segments.at(-1) ?? repo;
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

export function worktreeDeleteCall(row: WorktreeRow): VerbCall {
  return callOf(worktreeDelete, { path: row.path });
}

export function worktreeDeletable(
  row: WorktreeRow,
  sessions: ReadonlyMap<string, Pick<Session, "status">>,
): boolean {
  if (row.session === null) {
    return true;
  }
  return sessions.get(row.session)?.status === "archived";
}

export function worktreeResumeCall(row: WorktreeRow): VerbCall | null {
  return row.session === null ? null : callOf(sessionResume, { name: row.session });
}

export function cleanupKey(count: number): MessageKey {
  return count === 1 ? "worktrees.cleanup.one" : "worktrees.cleanup.many";
}

export function mergedWorktrees(
  rows: readonly WorktreeRow[],
  sessions: ReadonlyMap<string, Pick<Session, "status">>,
): WorktreeRow[] {
  return rows.filter((row) => row.merged === true && worktreeDeletable(row, sessions));
}

export const worktreeListVerb = family("worktree").read("list", parseWorktreeList, { json: true });

export const worktreeBranchesVerb = family("worktree").read("branches", parseBranches, {
  json: true,
  params: { project: textParam(true), repo: textParam() },
});
