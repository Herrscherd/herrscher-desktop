import type { ForgeIssue, ForgePull } from "./forge";
import { normalizeSearch } from "./models";
import {
  type BranchList,
  type BranchOption,
  branchOptions,
  type LocalBranch,
  repoShortName,
  type WorktreeRow,
} from "./worktrees";

export type BranchGroupKind = "default" | "worktree" | "local" | "pull";

interface NamedBranch {
  name: string;
}

export type BranchRow = NamedBranch & { index: number } & (
    | { kind: "default" }
    | { kind: "worktree"; local: LocalBranch | null; worktree: WorktreeRow | null }
    | { kind: "local"; option: BranchOption; local: LocalBranch | null }
    | { kind: "pull"; pull: ForgePull }
  );

type Unplaced<Row> = Row extends { index: number } ? Omit<Row, "index"> : never;

export interface BranchGroup {
  kind: BranchGroupKind;
  rows: BranchRow[];
}

export interface BranchSources {
  list: BranchList;
  worktrees: readonly WorktreeRow[];
  pulls: readonly ForgePull[];
}

export const createRowIndex = 0;

export function knownBranches(list: BranchList): BranchOption[] {
  const options = branchOptions(list);
  const listed = new Set(options.map((option) => option.name));
  const others = list.local
    .filter((branch) => !listed.has(branch.name))
    .map(({ name, checkedOut }) => ({ name, current: false, isDefault: false, checkedOut }));
  return [...options, ...others];
}

export function creatableBranch(list: BranchList, query: string): string | null {
  const typed = query.trim();
  const isKnown = knownBranches(list).some(({ name }) => matchOf(name, typed) === "exact");
  return list.acceptsBranchName !== true || typed === "" || isKnown ? null : typed;
}

export function proposedIssue(list: BranchList, issue: ForgeIssue | null): ForgeIssue | null {
  return list.acceptsBranchName === true ? issue : null;
}

export function branchGroups(
  { list, worktrees, pulls }: BranchSources,
  query: string,
): BranchGroup[] {
  const creating = creatableBranch(list, query) !== null;
  const known = knownBranches(list);
  const names = new Set(known.map(({ name }) => name));
  const rows: Unplaced<BranchRow>[] = [
    ...known.map((option) => rowOf(option, list, worktrees)),
    ...pulls
      .filter(({ head }) => !names.has(head))
      .map((pull) => ({ kind: "pull" as const, name: pull.head, pull })),
  ].filter(({ kind }) => !(creating && kind === "default"));
  const ranked = rankBranches(rows, query);
  const shown = creating ? ranked : ranked.filter(({ name }) => matchOf(name, query) !== "none");
  let index = creating ? createRowIndex + 1 : createRowIndex;
  return kindsInOrder(shown, query).map((kind) => ({
    kind,
    rows: shown.filter((row) => row.kind === kind).map((row) => ({ ...row, index: index++ })),
  }));
}

const groupOrder: readonly BranchGroupKind[] = ["default", "worktree", "local", "pull"];

function kindsInOrder(rows: readonly Unplaced<BranchRow>[], query: string): BranchGroupKind[] {
  const exact = rows.find(({ name }) => matchOf(name, query) === "exact")?.kind;
  const present = groupOrder.filter((kind) => rows.some((row) => row.kind === kind));
  return exact === undefined ? present : [exact, ...present.filter((kind) => kind !== exact)];
}

function rowOf(
  option: BranchOption,
  list: BranchList,
  worktrees: readonly WorktreeRow[],
): Unplaced<BranchRow> {
  const { name } = option;
  const local = list.local.find((branch) => branch.name === name) ?? null;
  if (option.checkedOut) {
    return { kind: "worktree", name, local, worktree: worktreeHolding(name, list, worktrees) };
  }
  return option.isDefault && local === null
    ? { kind: "default", name }
    : { kind: "local", name, option, local };
}

function worktreeHolding(
  branch: string,
  list: BranchList,
  worktrees: readonly WorktreeRow[],
): WorktreeRow | null {
  const repo = repoShortName(list.repo);
  return worktrees.find((row) => row.branch === branch && repoShortName(row.repo) === repo) ?? null;
}

type BranchMatch = "exact" | "partial" | "none";

const matchRanks: Record<BranchMatch, number> = { exact: 0, partial: 1, none: 2 };

function matchOf(name: string, query: string): BranchMatch {
  const needle = normalizeSearch(query.trim());
  const normalized = normalizeSearch(name);
  if (normalized === needle) {
    return "exact";
  }
  return normalized.includes(needle) ? "partial" : "none";
}

export function rankBranches<Branch extends NamedBranch>(
  branches: readonly Branch[],
  query: string,
): Branch[] {
  const rankOf = ({ name }: Branch) => matchRanks[matchOf(name, query)];
  return [...branches].sort((left, right) => rankOf(left) - rankOf(right));
}

export function resolveTypedBranch(
  typed: string,
  branches: readonly BranchOption[],
): string | null {
  const trimmed = typed.trim();
  if (trimmed === "") {
    return null;
  }
  const needle = normalizeSearch(trimmed);
  const [onlyMatch, ...others] = branches.filter(
    (branch) => normalizeSearch(branch.name) === needle,
  );
  return onlyMatch !== undefined && others.length === 0 ? onlyMatch.name : trimmed;
}
