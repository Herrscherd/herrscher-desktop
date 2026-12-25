import { normalizeSearch } from "./models";
import { type BranchList, type BranchOption, branchOptions, type LocalBranch } from "./worktrees";

export type BranchGroupKind = "default" | "worktree" | "local";

export interface BranchRow {
  index: number;
  option: BranchOption;
  local: LocalBranch | null;
}

export interface BranchGroup {
  kind: BranchGroupKind;
  rows: BranchRow[];
}

export function knownBranches(list: BranchList): BranchOption[] {
  const options = branchOptions(list);
  const listed = new Set(options.map((option) => option.name));
  const others = list.local
    .filter((branch) => !listed.has(branch.name))
    .map(({ name, checkedOut }) => ({ name, current: false, isDefault: false, checkedOut }));
  return [...options, ...others];
}

export function branchGroups(list: BranchList, query: string): BranchGroup[] {
  const localByName = new Map(list.local.map((branch) => [branch.name, branch]));
  const optionsByKind = new Map<BranchGroupKind, BranchOption[]>();
  for (const option of rankBranches(knownBranches(list), query)) {
    const kind = groupKindOf(option, localByName.has(option.name));
    optionsByKind.set(kind, [...(optionsByKind.get(kind) ?? []), option]);
  }
  let index = 0;
  return [...optionsByKind].map(([kind, options]) => ({
    kind,
    rows: options.map((option) => ({
      index: index++,
      option,
      local: localByName.get(option.name) ?? null,
    })),
  }));
}

function groupKindOf(option: BranchOption, isLocal: boolean): BranchGroupKind {
  if (option.checkedOut) {
    return "worktree";
  }
  return option.isDefault && !isLocal ? "default" : "local";
}

export function rankBranches(options: readonly BranchOption[], query: string): BranchOption[] {
  const needle = normalizeSearch(query.trim());
  const matching = options.filter((option) => normalizeSearch(option.name).includes(needle));
  const exact = matching.filter((option) => normalizeSearch(option.name) === needle);
  const partial = matching.filter((option) => normalizeSearch(option.name) !== needle);
  return [...exact, ...partial];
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

export function keepHighlight(
  previous: readonly string[],
  next: readonly string[],
  highlighted: number,
): number {
  return sameNames(previous, next) ? highlighted : -1;
}

function sameNames(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((name, index) => name === right[index]);
}
