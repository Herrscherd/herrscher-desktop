import { decodeJson, isRow, type Row, text } from "./wire";

export type PullRequestState = "open" | "closed" | "merged" | "unknown";

export interface PullRequest {
  number: number;
  title: string;
  url: string | null;
  state: PullRequestState;
  draft: boolean;
  head: string;
  base: string;
  headSha: string;
}

export interface PullRequestCheck {
  name: string;
  status: string;
  conclusion: string;
  url: string | null;
}

const pullRequestStates: readonly PullRequestState[] = ["open", "closed", "merged"];

function pullRequestState(value: unknown): PullRequestState {
  return pullRequestStates.find((state) => state === value) ?? "unknown";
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

export function parsePullRequest(json: string): PullRequest | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const number = decoded.number;
  if (typeof number !== "number" || !Number.isInteger(number) || number <= 0) {
    return null;
  }
  return {
    number,
    title: text(decoded, "title"),
    url: secureLink(decoded, "url"),
    state: pullRequestState(decoded.state),
    draft: decoded.draft === true,
    head: text(decoded, "head"),
    base: text(decoded, "base"),
    headSha: text(decoded, "headSha"),
  };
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
          },
        ]
      : [],
  );
}

export const checkStatuses = [
  "queued",
  "in_progress",
  "completed",
  "waiting",
  "pending",
  "requested",
] as const;

export const checkConclusions = [
  "success",
  "failure",
  "neutral",
  "cancelled",
  "skipped",
  "timed_out",
  "action_required",
  "stale",
  "startup_failure",
] as const;

export function knownValue<T extends string>(known: readonly T[], value: string): T | null {
  return known.find((candidate) => candidate === value) ?? null;
}

export type PanelTab = "session" | "git" | "agents";

export function pullRequestWatchTarget(tab: PanelTab, name: string): string | null {
  return tab === "git" ? name : null;
}
