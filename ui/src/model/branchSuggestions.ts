import { normalizeSearch } from "./models";
import type { BranchOption } from "./worktrees";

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
  if (branches.some((branch) => branch.name === trimmed)) {
    return trimmed;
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
