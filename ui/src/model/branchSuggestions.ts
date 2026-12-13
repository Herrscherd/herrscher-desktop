import { normalizeSearch } from "./models";
import type { BranchOption } from "./worktrees";

export function rankBranches(options: readonly BranchOption[], query: string): BranchOption[] {
  const needle = normalizeSearch(query.trim());
  const matching = options.filter((option) => normalizeSearch(option.name).includes(needle));
  const exact = matching.filter((option) => normalizeSearch(option.name) === needle);
  const partial = matching.filter((option) => normalizeSearch(option.name) !== needle);
  return [...exact, ...partial];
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

export function branchOnEnter(
  suggestions: readonly BranchOption[],
  typed: string,
  highlighted: number,
): string {
  const option = suggestions[highlighted];
  return option === undefined ? typed : option.name;
}

export function typedBranch(query: string): string | null {
  const name = query.trim();
  return name === "" ? null : name;
}
