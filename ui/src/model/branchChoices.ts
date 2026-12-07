import { applyLatest, latestRequests } from "./latestRequests";
import type { Reading } from "./listing";
import type { BranchList } from "./worktrees";

export type BranchChoices = Reading<BranchList> | null;

export type BranchPickerStatus = "idle" | "loading" | "ready" | "failed";

export interface BranchChoicesLoader {
  request: (project: string) => Promise<void>;
  clear: () => void;
}

export function branchProjectOf(raw: string): string {
  return raw.trim();
}

export function branchPickerStatus(project: string, choices: BranchChoices): BranchPickerStatus {
  if (project === "") {
    return "idle";
  }
  if (choices === null) {
    return "loading";
  }
  return choices.ok ? "ready" : "failed";
}

export function branchChoicesLoader(
  load: (project: string) => Promise<Reading<BranchList>>,
  apply: (choices: BranchChoices) => void,
): BranchChoicesLoader {
  const start = latestRequests();
  return {
    request: (project) => {
      apply(null);
      return applyLatest(
        start,
        () => (project === "" ? Promise.resolve(null) : load(project)),
        apply,
      );
    },
    clear: () => {
      start();
      apply(null);
    },
  };
}
