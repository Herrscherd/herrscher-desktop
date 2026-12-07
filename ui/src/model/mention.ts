import type { Language } from "../i18n";
import { type ListboxKeyAction, listboxKeyAction } from "./listbox";
import { type Reading, reading } from "./listing";
import { type PullRequest, type PullRequestState, parsePullRequest } from "./pr";
import { decodeJson, isRow, positiveNumber, type Row, text } from "./wire";

export type MentionKind = "issue" | "pullRequest";

export interface MentionItem {
  kind: MentionKind;
  number: number;
  title: string;
  state: PullRequestState;
}

export interface IssueListing {
  issues: MentionItem[];
  truncated: boolean;
}

export interface MentionSources {
  issues: Reading<IssueListing>;
  pullRequest: Reading<PullRequest>;
}

export interface MentionTrigger {
  start: number;
  end: number;
  query: string;
}

export function issueListingArgv(session: string): string[] {
  return ["session", "issue", "list", `--name=${session}`, "--json"];
}

export function pullRequestArgv(session: string): string[] {
  return ["session", "pr", "status", `--name=${session}`, "--json"];
}

const issueStates: readonly PullRequestState[] = ["open", "closed"];

function issueState(value: string): PullRequestState {
  return issueStates.find((state) => state === value) ?? "unknown";
}

function issueOf(row: Row): MentionItem[] {
  const number = positiveNumber(row, "number");
  if (number === 0) {
    return [];
  }
  return [
    { kind: "issue", number, title: text(row, "title"), state: issueState(text(row, "state")) },
  ];
}

export function parseIssueListing(json: string): IssueListing | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.issues) || typeof decoded.truncated !== "boolean") {
    return null;
  }
  return {
    issues: decoded.issues.flatMap((row) => (isRow(row) ? issueOf(row) : [])),
    truncated: decoded.truncated,
  };
}

export function pullRequestItem(pullRequest: PullRequest): MentionItem {
  return {
    kind: "pullRequest",
    number: pullRequest.number,
    title: pullRequest.title,
    state: pullRequest.state,
  };
}

export function mentionItems(sources: MentionSources): MentionItem[] {
  const pullRequest = sources.pullRequest.ok ? [pullRequestItem(sources.pullRequest.value)] : [];
  const issues = sources.issues.ok ? sources.issues.value.issues : [];
  return [...pullRequest, ...issues];
}

export function mentionTrigger(value: string, caret: number): MentionTrigger | null {
  const before = value.slice(0, caret);
  const match = /(?:^|\s)#([^\s#]*)$/.exec(before);
  if (match === null) {
    return null;
  }
  const query = match[1] ?? "";
  return { start: before.length - query.length - 1, end: caret, query };
}

export type MentionKeyAction = "close" | "choose" | ListboxKeyAction;

export function mentionKeyAction(
  key: string,
  shiftKey: boolean,
  count: number,
): MentionKeyAction | null {
  if (key === "Escape") {
    return "close";
  }
  if (count === 0 || (key === "Enter" && shiftKey)) {
    return null;
  }
  return listboxKeyAction(key);
}

export function filterMentions(items: MentionItem[], query: string): MentionItem[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return items;
  }
  return items.filter(
    (item) => String(item.number).startsWith(needle) || item.title.toLowerCase().includes(needle),
  );
}

export function insertMention(
  value: string,
  trigger: MentionTrigger,
  number: number,
): { value: string; caret: number } {
  const reference = `#${number} `;
  return {
    value: value.slice(0, trigger.start) + reference + value.slice(trigger.end),
    caret: trigger.start + reference.length,
  };
}

export async function loadMentionSources(
  session: string,
  language: Language,
): Promise<MentionSources> {
  const [issues, pullRequest] = await Promise.all([
    reading(issueListingArgv(session), language, parseIssueListing, "session issue list"),
    reading(pullRequestArgv(session), language, parsePullRequest, "session pr status"),
  ]);
  return { issues, pullRequest };
}

interface CachedSources {
  at: number;
  sources: MentionSources;
}

export function createMentionCache(
  load: (session: string) => Promise<MentionSources>,
  clock: () => number,
  maxAge: number,
): (session: string) => Promise<MentionSources> {
  const entries = new Map<string, CachedSources>();
  return async (session) => {
    const known = entries.get(session);
    if (known !== undefined && clock() - known.at < maxAge) {
      return known.sources;
    }
    const sources = await load(session);
    if (sources.issues.ok) {
      entries.set(session, { at: clock(), sources });
    }
    return sources;
  };
}
