import type { Translate } from "../i18n";
import { conclusionKey, type ConclusionKey } from "./checkConclusion";
import { checkConclusions, checkStatuses, knownValue, type PullRequestCheck } from "./pr";

export type CheckStatusKey =
  | "git.checkStatus.queued"
  | "git.checkStatus.in_progress"
  | "git.checkStatus.completed";

const statusKeys: Record<(typeof checkStatuses)[number], CheckStatusKey> = {
  queued: "git.checkStatus.queued",
  in_progress: "git.checkStatus.in_progress",
  completed: "git.checkStatus.completed",
};

export function checkStatusKey(status: string): CheckStatusKey | null {
  const known = knownValue(checkStatuses, status);
  return known === null ? null : statusKeys[known];
}

export function checkLabelKey(
  check: Pick<PullRequestCheck, "status" | "conclusion">,
): ConclusionKey | CheckStatusKey | null {
  const conclusion = knownValue(checkConclusions, check.conclusion);
  if (conclusion !== null) {
    return conclusionKey(conclusion);
  }
  return checkStatusKey(check.status);
}

export function checkLabel(check: PullRequestCheck, t: Translate): string {
  const key = checkLabelKey(check);
  if (key !== null) {
    return t(key);
  }
  return check.conclusion === "" ? check.status : check.conclusion;
}
