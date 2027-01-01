import { callOf, type VerbCall } from "../verbs/call";
import { worktreeDelete, worktreeDeleteBranch } from "../verbs/catalog";
import { family, text as textParam } from "../verbs/declare";
import { homePath } from "./format";
import type { SessionForm } from "./newSession";
import type { ProjectRow } from "./projects";
import type { Session } from "./sessions";
import { decodeJson, instant, isRow, text, textList } from "./wire";

export interface WorktreeRow {
  path: string;
  host: string;
  repo: string;
  session: string | null;
  missing: boolean;
  broken: boolean;
  branch: string;
  base: string;
  head: string;
  dirty: boolean;
  merged: boolean | null;
  ahead: number | null;
  unpushed: number | null;
  size: number | null;
  sizeComplete: boolean;
  freeSince: number | null;
}

export type WorktreeState =
  | { kind: "missing" | "broken" | "dirty" | "merged" | "clean" }
  | { kind: "pull"; number: number }
  | { kind: "unpushed"; count: number };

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
  localTruncated: boolean;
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
      host: text(row, "host"),
      repo: text(row, "repo"),
      session: nullableText(row.session),
      missing: row.missing === true,
      broken: row.broken === true,
      branch: text(row, "branch"),
      base: text(row, "base"),
      head: text(row, "head"),
      dirty: row.dirty === true,
      merged: typeof row.merged === "boolean" ? row.merged : null,
      ahead: nullableCount(row.ahead),
      unpushed: nullableCount(row.unpushed),
      size: nullableCount(row.size),
      sizeComplete: row.sizeComplete !== false,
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
    localTruncated: decoded.localTruncated === true,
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

export function worktreeState(row: WorktreeRow, pullRequest: number | null): WorktreeState {
  if (row.missing) {
    return { kind: "missing" };
  }
  if (row.broken) {
    return { kind: "broken" };
  }
  if (row.dirty) {
    return { kind: "dirty" };
  }
  if (row.merged === true) {
    return { kind: "merged" };
  }
  if (pullRequest !== null) {
    return { kind: "pull", number: pullRequest };
  }
  if (row.unpushed !== null && row.unpushed > 0) {
    return { kind: "unpushed", count: row.unpushed };
  }
  return { kind: "clean" };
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

export function worktreeLocation(row: WorktreeRow): string {
  const folder = homePath(row.path);
  return row.host === "" ? folder : `${row.host}:${folder}`;
}

export function repoShortName(repo: string): string {
  const segments = repo.split("/").filter((segment) => segment !== "");
  return segments.at(-1) ?? repo;
}

export function worktreeRepos(
  rows: readonly WorktreeRow[],
  projects: readonly ProjectRow[],
): WorktreeRepo[] {
  const groups = new Map<string, WorktreeRow[]>();
  for (const row of rows) {
    groups.set(row.repo, [...(groups.get(row.repo) ?? []), row]);
  }
  const held = new Set([...groups.keys()].map(repoShortName));
  for (const repo of projects.flatMap((project) => project.repos)) {
    if (!held.has(repoShortName(repo))) {
      groups.set(repo, []);
    }
  }
  return [...groups].map(([repo, repoRows]) => ({ repo, rows: repoRows }));
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export function worktreeDeleteCall(row: WorktreeRow): VerbCall {
  return callOf(
    worktreeDelete,
    row.host === "" ? { path: row.path } : { path: row.path, host: row.host },
  );
}

export function releasedWorktrees(
  rows: readonly WorktreeRow[],
  sessions: ReadonlyMap<string, Pick<Session, "status">>,
): WorktreeRow[] {
  return rows.map((row) =>
    row.session !== null && sessions.get(row.session)?.status === "archived"
      ? { ...row, session: null }
      : row,
  );
}

export function resumesHere(row: WorktreeRow): boolean {
  return row.host === "";
}

export function worktreeNameOf(path: string): string {
  return (
    path
      .split("/")
      .filter((segment) => segment !== "")
      .at(-1) ?? path
  );
}

export function worktreeDraft(row: WorktreeRow, project: string): SessionForm {
  return { project, worktree: row.path };
}

export type UnsavedWork =
  | { kind: "dirty" }
  | { kind: "unpushed"; count: number }
  | { kind: "ahead"; count: number; base: string };

export function unsavedWork(row: WorktreeRow): UnsavedWork[] {
  const works: UnsavedWork[] = row.dirty ? [{ kind: "dirty" }] : [];
  if (row.unpushed !== null) {
    return row.unpushed > 0 ? [...works, { kind: "unpushed", count: row.unpushed }] : works;
  }
  return row.merged !== true && row.ahead !== null && row.ahead > 0
    ? [...works, { kind: "ahead", count: row.ahead, base: row.base }]
    : works;
}

export interface WorktreeFigures {
  total: number;
  used: number;
  bytes: number | null;
  mergedBytes: number;
  partial: boolean;
}

export function worktreeFigures(rows: readonly WorktreeRow[]): WorktreeFigures {
  const measured = rows.filter((row) => row.size !== null);
  return {
    total: rows.length,
    used: rows.filter((row) => row.session !== null).length,
    bytes: measured.length === 0 ? null : diskBytes(measured),
    mergedBytes: diskBytes(measured.filter((row) => row.merged === true)),
    partial: rows.some((row) => !row.missing && (row.size === null || !row.sizeComplete)),
  };
}

export function diskBytes(rows: readonly WorktreeRow[]): number {
  return rows.reduce((sum, row) => sum + (row.size ?? 0), 0);
}

export interface BranchFigures {
  total: number;
  merged: number;
  partial: boolean;
}

export function branchFigures(lists: readonly BranchList[]): BranchFigures {
  const local = lists.flatMap((list) => list.local);
  return {
    total: local.length,
    merged: local.filter((branch) => branch.merged === true).length,
    partial: lists.some((list) => list.localTruncated),
  };
}

export function projectOfRepo(repo: string, projects: readonly ProjectRow[]): string | null {
  const holder = projects.find((project) =>
    project.repos.some((name) => repoShortName(name) === repoShortName(repo)),
  );
  return holder?.name ?? null;
}

export function mergedWorktrees(rows: readonly WorktreeRow[]): WorktreeRow[] {
  return rows.filter((row) => row.merged === true && row.session === null);
}

export const worktreeListVerb = family("worktree").read("list", parseWorktreeList, { json: true });

export const worktreeBranchesVerb = family("worktree").read("branches", parseBranches, {
  json: true,
  params: { project: textParam(true), repo: textParam() },
});
