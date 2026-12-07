import { normalizeSearch } from "./models";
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

export function filterBranches(options: readonly BranchOption[], query: string): BranchOption[] {
  const needle = normalizeSearch(query.trim());
  return options.filter((option) => normalizeSearch(option.name).includes(needle));
}

export function freeBranch(options: readonly BranchOption[], query: string): string | null {
  const name = query.trim();
  if (name === "" || options.some((option) => option.name === name)) {
    return null;
  }
  return name;
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}
