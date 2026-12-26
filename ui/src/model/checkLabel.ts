import type { Language, Translate } from "../i18n";
import { type ConclusionKey, conclusionKey } from "./checkConclusion";
import { checkConclusions, checkStatuses, knownValue, type PullRequestCheck } from "./pr";
import { durationText } from "./time";

type CheckStatusKey =
  | "git.checkStatus.queued"
  | "git.checkStatus.in_progress"
  | "git.checkStatus.completed";

const statusKeys: Record<(typeof checkStatuses)[number], CheckStatusKey> = {
  queued: "git.checkStatus.queued",
  in_progress: "git.checkStatus.in_progress",
  completed: "git.checkStatus.completed",
};

function checkStatusKey(status: string): CheckStatusKey | null {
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
  return t(checkLabelKey(check) ?? "review.conclusion.unknown");
}

export function checkDurationText(
  check: Pick<PullRequestCheck, "status" | "conclusion" | "durationSeconds">,
  t: Translate,
): string | null {
  if (
    check.durationSeconds === null ||
    knownValue(checkStatuses, check.status) !== "completed" ||
    check.conclusion !== "success"
  ) {
    return null;
  }
  return durationText(check.durationSeconds * 1000, t);
}

export function checkShownText(check: PullRequestCheck, t: Translate, language: Language): string {
  return checkDurationText(check, t) ?? checkLabel(check, t).toLocaleLowerCase(language);
}

const failedConclusions = ["failure", "timed_out", "cancelled", "action_required"];
const neutralConclusions = ["skipped", "neutral"];

export type CheckMark = "passed" | "running" | "queued" | "neutral" | "failed";

export function checkMarkOf(check: Pick<PullRequestCheck, "status" | "conclusion">): CheckMark {
  if (knownValue(checkStatuses, check.status) === "in_progress") {
    return "running";
  }
  if (knownValue(checkStatuses, check.status) !== "completed") {
    return "queued";
  }
  if (check.conclusion === "success") {
    return "passed";
  }
  if (failedConclusions.some((conclusion) => conclusion === check.conclusion)) {
    return "failed";
  }
  if (neutralConclusions.some((conclusion) => conclusion === check.conclusion)) {
    return "neutral";
  }
  return "queued";
}
