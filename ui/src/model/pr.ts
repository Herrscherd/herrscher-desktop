import { decodeJson, isRow, type Row, text } from "./wire";

export type PullRequestState = "open" | "closed" | "merged" | "unknown";

export type MergeState = "unknown" | "clean" | "conflicting" | "blocked" | "behind" | "draft";

export type ChecksState = "unknown" | "none" | "pending" | "passed" | "failed" | "action_required";

export interface PullRequest {
  number: number;
  url: string | null;
  state: PullRequestState;
  draft: boolean;
  merge: MergeState;
  checks: ChecksState;
  headSha: string;
}

export type PullRequestShow = { recorded: false } | { recorded: true; pullRequest: PullRequest };

const pullRequestStates: readonly PullRequestState[] = ["open", "closed", "merged"];
const mergeStates: readonly MergeState[] = ["clean", "conflicting", "blocked", "behind", "draft"];
const checksStates: readonly ChecksState[] = [
  "none",
  "pending",
  "passed",
  "failed",
  "action_required",
];

function oneOf<T extends string>(known: readonly T[], value: unknown, fallback: T): T {
  return known.find((candidate) => candidate === value) ?? fallback;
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

function pullRequestNumber(row: Row): number | null {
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
  if (decoded.recorded !== true || number === null) {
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
      checks: oneOf(checksStates, decoded.checks, "unknown"),
      headSha: text(decoded, "headSha"),
    },
  };
}

export type PanelTab = "session" | "git" | "agents";

export function pullRequestWatchTarget(tab: PanelTab, name: string): string | null {
  return tab === "git" ? name : null;
}
