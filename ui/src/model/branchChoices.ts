import type { MessageKey } from "../i18n";
import { applyLatest, latestRequests } from "./latestRequests";
import type { Reading } from "./listing";
import type { BranchList } from "./worktrees";

export type BranchChoices = Reading<BranchList> | null;

export type BranchPickerStatus = "idle" | "loading" | "ready" | "failed";

const statusMessages: Record<Exclude<BranchPickerStatus, "ready">, MessageKey> = {
  idle: "newSession.branchNoProject",
  loading: "newSession.branchLoading",
  failed: "newSession.branchUnavailable",
};

export interface ProjectLoader {
  request: (project: string) => Promise<void>;
  clear: () => void;
}

export function branchProjectOf(raw: string): string {
  return raw.trim();
}

const typingPauseMs = 300;

export function branchLoadDelay(project: string, known: readonly string[]): number {
  return known.includes(project) ? 0 : typingPauseMs;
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

export function announcedBranchNaming(
  status: BranchPickerStatus,
  list: BranchList | undefined,
): boolean | null {
  return status === "loading" ? null : list?.acceptsBranchName === true;
}

export function branchListMessage(
  status: BranchPickerStatus,
  typed: string,
  shown: number,
): MessageKey | null {
  if (status !== "ready") {
    return statusMessages[status];
  }
  if (shown > 0) {
    return null;
  }
  return typed.trim() === "" ? "newSession.branchNone" : "newSession.branchNoMatch";
}

export function projectLoader<Choices>(
  load: (project: string) => Promise<Choices>,
  apply: (choices: Choices | null) => void,
): ProjectLoader {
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
