import type { Language } from "../i18n";
import {
  SessionPullRequestChecksValues,
  SessionPullRequestStateValues,
} from "../protocol/constants";
import { read } from "../verbs/call";
import { sessionPr } from "../verbs/families";
import { type AgentReview, agentReviewOf } from "./agentReview";
import type { Reading } from "./listing";
import { decodeJson, isRow, type Row, text } from "./wire";

export type PullRequestState = (typeof SessionPullRequestStateValues)[number];

export type MergeState = "unknown" | "clean" | "conflicting" | "blocked" | "behind" | "draft";

export type ChecksState = (typeof SessionPullRequestChecksValues)[number] | "unknown";

export interface PullRequest {
  number: number;
  url: string | null;
  state: PullRequestState;
  draft: boolean;
  merge: MergeState;
  checks: ChecksState;
  headSha: string;
  approvalMerges: boolean | null;
  review: AgentReview | null;
}

export interface PullRequestDetails {
  title: string;
  head: string;
  base: string;
}

export interface PullRequestCheck {
  name: string;
  status: string;
  conclusion: string;
  url: string | null;
  durationSeconds: number | null;
}

export interface PullRequestApproval {
  known: boolean;
  approved: boolean;
  approvedBySelf: boolean;
}

export type HeadLock = "headUnknown" | "headMoved";

export type ReviewedHead = { kind: "locked"; lock: HeadLock } | { kind: "shown"; sha: string };

export type MergeLock = HeadLock | "approvalUnknown" | "approval" | "checks" | "branch";

export type MergeStep =
  | { kind: "locked"; lock: MergeLock }
  | { kind: "ask"; head: string }
  | { kind: "confirm"; head: string };

export interface OwnReview {
  standing: "approved" | "awaited" | null;
  effect: "approved" | "merges" | "unlocks" | null;
}

export function reviewedHeadOf(diffHead: string, pullRequest: PullRequest): ReviewedHead {
  if (diffHead === "" || pullRequest.headSha === "") {
    return { kind: "locked", lock: "headUnknown" };
  }
  return diffHead === pullRequest.headSha
    ? { kind: "shown", sha: diffHead }
    : { kind: "locked", lock: "headMoved" };
}

export function mergeLockOf(
  pullRequest: PullRequest,
  approval: PullRequestApproval | null,
): MergeLock | null {
  if (approval === null || !approval.known) {
    return "approvalUnknown";
  }
  if (!approval.approved) {
    return "approval";
  }
  if (pullRequest.checks !== "passed" && pullRequest.checks !== "none") {
    return "checks";
  }
  return pullRequest.merge === "clean" ? null : "branch";
}

export function mergeStepOf(
  pullRequest: PullRequest,
  approval: PullRequestApproval | null,
  reviewed: ReviewedHead,
  confirmedHead: string | null,
): MergeStep {
  if (reviewed.kind === "locked") {
    return reviewed;
  }
  const lock = mergeLockOf(pullRequest, approval);
  if (lock !== null) {
    return { kind: "locked", lock };
  }
  return { kind: confirmedHead === reviewed.sha ? "confirm" : "ask", head: reviewed.sha };
}

export function ownReviewOf(pullRequest: PullRequest, approval: PullRequestApproval): OwnReview {
  if (approval.approvedBySelf) {
    return { standing: "approved", effect: "approved" };
  }
  const standing = approval.approved ? null : "awaited";
  if (pullRequest.approvalMerges === true) {
    return { standing, effect: "merges" };
  }
  const unlocks = pullRequest.approvalMerges === false && !approval.approved;
  return { standing, effect: unlocks ? "unlocks" : null };
}

export type PullRequestShow = { recorded: false } | { recorded: true; pullRequest: PullRequest };

const pullRequestStates: readonly PullRequestState[] = SessionPullRequestStateValues;
const mergeStates: readonly MergeState[] = ["clean", "conflicting", "blocked", "behind", "draft"];
const checksStates: readonly ChecksState[] = ["unknown", ...SessionPullRequestChecksValues];

function oneOf<T extends string>(known: readonly T[], value: unknown, fallback: T): T {
  return known.find((candidate) => candidate === value) ?? fallback;
}

export type ChecksTone = "sage" | "info" | "warn" | "ci-failed" | "di";

const checksTones: Record<ChecksState, ChecksTone> = {
  unknown: "di",
  none: "di",
  pending: "info",
  passed: "sage",
  failed: "ci-failed",
  action_required: "warn",
};

export function checksTone(checks: ChecksState): ChecksTone {
  return checksTones[checks];
}

export function checksStateOf(value: unknown): ChecksState | null {
  if (value === undefined) {
    return "unknown";
  }
  return checksStates.find((candidate) => candidate === value) ?? null;
}

function secureLink(row: Row, key: string): string | null {
  try {
    const link = new URL(text(row, key));
    const anonymous = link.username === "" && link.password === "";
    return link.protocol === "https:" && anonymous ? link.href : null;
  } catch {
    return null;
  }
}

export function pullRequestNumber(row: Row): number | null {
  const number = row.number;
  return typeof number === "number" && Number.isInteger(number) && number > 0 ? number : null;
}

export function parsePullRequestShow(json: string): PullRequestShow | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  if (decoded.recorded === false) {
    return { recorded: false };
  }
  const number = pullRequestNumber(decoded);
  const checks = checksStateOf(decoded.checks);
  if (decoded.recorded !== true || number === null || checks === null) {
    return null;
  }
  return {
    recorded: true,
    pullRequest: {
      number,
      url: secureLink(decoded, "url"),
      state: oneOf(pullRequestStates, decoded.state, "unknown"),
      draft: decoded.draft === true,
      merge: oneOf(mergeStates, decoded.merge, "unknown"),
      checks,
      headSha: text(decoded, "headSha"),
      approvalMerges: typeof decoded.approvalMerges === "boolean" ? decoded.approvalMerges : null,
      review: agentReviewOf(decoded.review),
    },
  };
}

export const checkStatuses = ["queued", "in_progress", "completed"] as const;

export const checkConclusions = [
  "success",
  "failure",
  "neutral",
  "cancelled",
  "skipped",
  "timed_out",
  "action_required",
  "other",
] as const;

export function knownValue<T extends string>(known: readonly T[], value: string): T | null {
  return known.find((candidate) => candidate === value) ?? null;
}

export function loadPullRequestShow(
  name: string,
  language: Language,
): Promise<Reading<PullRequestShow>> {
  return read(pullRequestShowVerb, { name }, language);
}

export function loadPullRequestDetails(
  name: string,
  language: Language,
): Promise<Reading<PullRequestDetails>> {
  return read(pullRequestDetailsVerb, { name }, language);
}

export function parsePullRequestDetails(json: string): PullRequestDetails | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return {
    title: text(decoded, "title"),
    head: text(decoded, "head"),
    base: text(decoded, "base"),
  };
}

function wholeSeconds(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function parseChecks(json: string): PullRequestCheck[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.flatMap((row) =>
    isRow(row)
      ? [
          {
            name: text(row, "name"),
            status: text(row, "status"),
            conclusion: text(row, "conclusion"),
            url: secureLink(row, "url"),
            durationSeconds: wholeSeconds(row, "durationSeconds"),
          },
        ]
      : [],
  );
}

export function parseApproval(json: string): PullRequestApproval | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const reviewers = Array.isArray(decoded.reviewers) ? decoded.reviewers.filter(isRow) : [];
  const current = reviewers.filter((reviewer) => reviewer.stale !== true);
  return {
    known: decoded.known === true,
    approved:
      current.some((reviewer) => reviewer.state === "approved") &&
      !current.some((reviewer) => reviewer.state === "changes_requested"),
    approvedBySelf: current.some(
      (reviewer) => reviewer.self === true && reviewer.state === "approved",
    ),
  };
}

const approvalVerb = sessionPr.read("reviewers", parseApproval, { json: true });

export function loadApproval(
  name: string,
  language: Language,
): Promise<Reading<PullRequestApproval>> {
  return read(approvalVerb, { name }, language);
}

export type PanelTab = "session" | "git" | "agents";

export function pullRequestWatchTarget(
  tab: PanelTab,
  name: string,
  hasPullRequest: boolean,
): string | null {
  return tab === "git" || (tab === "session" && hasPullRequest) ? name : null;
}

export const pullRequestShowVerb = sessionPr.read("show", parsePullRequestShow, { json: true });

export const pullRequestDetailsVerb = sessionPr.read("status", parsePullRequestDetails, {
  json: true,
});
