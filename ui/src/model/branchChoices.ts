import { applyLatest, latestRequests } from "./latestRequests";
import type { Reading } from "./listing";
import type { BranchList } from "./worktrees";

export type BranchChoices = Reading<BranchList> | null;

export function branchChoicesLoader(
  load: (project: string) => Promise<Reading<BranchList>>,
  apply: (choices: BranchChoices) => void,
): (project: string) => Promise<void> {
  const start = latestRequests();
  return (project) => {
    apply(null);
    return applyLatest(
      start,
      () => (project === "" ? Promise.resolve(null) : load(project)),
      apply,
    );
  };
}
