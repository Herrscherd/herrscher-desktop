import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { sessions } from "../verbs/families";
import { type AgentReview, agentReviewOf, wholeCount } from "./agentReview";
import type { Reading } from "./listing";
import { type ChecksState, checksStateOf, pullRequestNumber } from "./pr";
import { decodeJson, isRow, type Row, text } from "./wire";

export interface InboxEntry {
  session: string;
  number: number;
  title: string;
  author: string;
  mine: boolean | null;
  added: number | null;
  removed: number | null;
  checks: ChecksState;
  headSha: string;
  awaitsUser: boolean;
  review: AgentReview | null;
}

export const inboxTabs = ["waiting", "mine", "all"] as const;

export type InboxTab = (typeof inboxTabs)[number];

export type InboxGroupKind = "waiting" | "reviewed" | "other";

export interface InboxGroup {
  kind: InboxGroupKind;
  entries: InboxEntry[];
}

const groupKinds: readonly InboxGroupKind[] = ["waiting", "reviewed", "other"];

function entryOf(row: Row): InboxEntry | null {
  const session = text(row, "session");
  const number = pullRequestNumber(row);
  const checks = checksStateOf(row.checks);
  if (session === "" || number === null || checks === null) {
    return null;
  }
  return {
    session,
    number,
    title: text(row, "title"),
    author: text(row, "author"),
    mine: typeof row.mine === "boolean" ? row.mine : null,
    added: wholeCount(row, "added"),
    removed: wholeCount(row, "removed"),
    checks,
    headSha: text(row, "headSha"),
    awaitsUser: row.awaitsUser === true,
    review: agentReviewOf(row.review),
  };
}

export function parseInbox(json: string): InboxEntry[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.flatMap((row) => {
    const entry = isRow(row) ? entryOf(row) : null;
    return entry === null ? [] : [entry];
  });
}

const inboxVerb = sessions.with({ segment: "pr" }).read("inbox", parseInbox, { json: true });

export function loadInbox(language: Language): Promise<Reading<InboxEntry[]>> {
  return read(inboxVerb, {}, language);
}

export function groupKindOf(entry: InboxEntry): InboxGroupKind {
  if (entry.awaitsUser) {
    return "waiting";
  }
  return entry.review === null || entry.review.state === "running" ? "other" : "reviewed";
}

function inTab(entry: InboxEntry, tab: InboxTab): boolean {
  if (tab === "mine") {
    return entry.mine === true;
  }
  return tab === "all" || groupKindOf(entry) !== "other";
}

export function inboxGroups(entries: readonly InboxEntry[], tab: InboxTab): InboxGroup[] {
  const shown = entries.filter((entry) => inTab(entry, tab));
  return groupKinds.flatMap((kind) => {
    const members = shown.filter((entry) => groupKindOf(entry) === kind);
    return members.length === 0 ? [] : [{ kind, entries: members }];
  });
}

export function inboxTabCount(entries: readonly InboxEntry[], tab: InboxTab): number {
  return tab === "waiting"
    ? entries.filter((entry) => entry.awaitsUser).length
    : entries.filter((entry) => inTab(entry, tab)).length;
}

export function offeredTabs(entries: readonly InboxEntry[]): InboxTab[] {
  const known = entries.some((entry) => entry.mine !== null);
  return inboxTabs.filter((tab) => tab !== "mine" || known);
}
