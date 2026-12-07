import { normalizeSearch } from "./models";
import type { BranchOption } from "./worktrees";

export function rankBranches(options: readonly BranchOption[], query: string): BranchOption[] {
  const needle = normalizeSearch(query.trim());
  const matching = options.filter((option) => normalizeSearch(option.name).includes(needle));
  const exact = matching.filter((option) => normalizeSearch(option.name) === needle);
  const partial = matching.filter((option) => normalizeSearch(option.name) !== needle);
  return [...exact, ...partial];
}

export function branchOnEnter(
  suggestions: readonly BranchOption[],
  typed: string,
  highlighted: number,
): string {
  const option = suggestions[highlighted];
  return option === undefined ? typed : option.name;
}
