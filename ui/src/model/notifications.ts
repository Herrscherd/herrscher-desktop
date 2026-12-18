import type { MessageKey, MessageParams } from "../i18n";
import type { EventFrame, TurnOutcome } from "./eventFrame";
import { type Notice, noticeLook } from "./health";
import type { Approval } from "./overview";

export interface NotificationItem {
  kind: "approval";
  key: string;
  session: string;
  at: number;
  approvalId: string;
  tool: string;
  subject: string;
}

export interface PullRequestMerged {
  kind: "pullRequestMerged";
  key: string;
  session: string;
  at: number;
  number: string;
}

export interface TurnFinished {
  kind: "turnFinished";
  key: string;
  session: string;
  at: number;
}

export interface SessionNotice {
  kind: "sessionNotice";
  key: string;
  session: string;
  at: number;
  title: MessageKey;
  detail: MessageKey;
  params: MessageParams;
}

export type ToastItem = NotificationItem | PullRequestMerged | TurnFinished | SessionNotice;

export interface ToastEntry {
  item: ToastItem;
  shownAt: number;
}

export const toastLifetimeMilliseconds = 6000;
export const toastLimit = 3;

export const sessionPullRequestMergedCode = 62;
const pullRequestNumberArg = "Number";

export function pullRequestMergedOf(
  session: string,
  notice: Notice | null,
  at: number,
): PullRequestMerged | null {
  if (notice === null || notice.code !== sessionPullRequestMergedCode) {
    return null;
  }
  const number = notice.args.find((arg) => arg.name === pullRequestNumberArg)?.value ?? "";
  if (number === "") {
    return null;
  }
  return {
    kind: "pullRequestMerged",
    key: `pullRequestMerged:${session}:${number}`,
    session,
    at,
    number,
  };
}

const sessionNoticeTitles = new Map<number, MessageKey>([
  [106, "notifications.fleet.vendorDown"],
  [107, "notifications.fleet.fallbackDown"],
]);

export function sessionNoticeOf(
  session: string,
  frame: EventFrame,
  at: number,
): SessionNotice | null {
  if (frame.t !== "notice" || frame.notice === null) {
    return null;
  }
  const title = sessionNoticeTitles.get(frame.notice.code);
  if (title === undefined) {
    return null;
  }
  const look = noticeLook(frame.notice);
  return {
    kind: "sessionNotice",
    key: `sessionNotice:${session}:${frame.seq}`,
    session,
    at,
    title,
    detail: look.key,
    params: look.params,
  };
}

export interface ReplyState {
  done: boolean;
  outcome: TurnOutcome | null;
  seq: number;
}

export function turnFinishedOf(
  session: string,
  reply: ReplyState,
  at: number,
): TurnFinished | null {
  if (!reply.done || reply.outcome === "interrupted") {
    return null;
  }
  return {
    kind: "turnFinished",
    key: `turnFinished:${session}:${reply.seq}`,
    session,
    at,
  };
}

export function approvalNotifications(
  approvals: readonly Approval[],
  readAt: number,
): NotificationItem[] {
  return approvals.map((approval) => ({
    kind: "approval",
    key: `approval:${approval.id}`,
    session: approval.session,
    at: readAt - approval.ageMs,
    approvalId: approval.id,
    tool: approval.tool,
    subject: approval.subject,
  }));
}

export type FleetTone = "warn" | "err";

interface FleetLook {
  title: MessageKey;
  detail: MessageKey;
  args: readonly string[];
  tone: FleetTone;
  sessionArg?: string;
}

const fleetLooks = new Map<number, FleetLook>([
  [
    125,
    {
      title: "notifications.fleet.hostOffline",
      detail: "notifications.fleet.hostOffline.detail",
      args: ["Host"],
      tone: "err",
    },
  ],
  [
    126,
    {
      title: "notifications.fleet.quotaLow",
      detail: "notifications.fleet.quotaLow.detail",
      args: ["Backend", "Account", "Percent"],
      tone: "warn",
    },
  ],
  [
    127,
    {
      title: "notifications.fleet.skillPending",
      detail: "notifications.fleet.skillPending.detail",
      args: ["Key"],
      tone: "warn",
    },
  ],
  [
    128,
    {
      title: "notifications.fleet.checksRed",
      detail: "notifications.fleet.checksRed.detail",
      args: ["Name", "Number"],
      tone: "err",
      sessionArg: "Name",
    },
  ],
]);

const unknownNoticeKey: MessageKey = "health.notice.unknown";

export interface FleetNotice {
  kind: "fleet";
  key: string;
  at: number;
  title: MessageKey;
  tone: FleetTone;
  detail: MessageKey;
  params: MessageParams;
  session: string | null;
}

export function fleetNoticeOf(frame: EventFrame, at: number): FleetNotice | null {
  if (frame.t !== "notice" || frame.session !== "" || frame.notice === null) {
    return null;
  }
  const notice = frame.notice;
  const look = fleetLooks.get(notice.code);
  if (look === undefined) {
    return null;
  }
  const key = fleetKeyOf(frame.seq, notice);
  const session = openedSessionOf(look, notice);
  const params: MessageParams = {};
  for (const argName of look.args) {
    const arg = notice.args.find((candidate) => candidate.name === argName);
    if (arg === undefined) {
      return {
        kind: "fleet",
        key,
        at,
        title: look.title,
        tone: look.tone,
        detail: unknownNoticeKey,
        params: { code: notice.code },
        session,
      };
    }
    params[argName.toLowerCase()] = arg.value;
  }
  return {
    kind: "fleet",
    key,
    at,
    title: look.title,
    tone: look.tone,
    detail: look.detail,
    params,
    session,
  };
}

function openedSessionOf(look: FleetLook, notice: Notice): string | null {
  if (look.sessionArg === undefined) {
    return null;
  }
  const name = notice.args.find((arg) => arg.name === look.sessionArg)?.value ?? "";
  return name === "" ? null : name;
}

function fleetKeyOf(seq: number, notice: Notice): string {
  const values = notice.args.map((arg) => arg.value).join("|");
  return `fleet:${seq}:${notice.code}:${values}`;
}

export const fleetNoticeLimit = 50;

export function appendFleetNotice(
  notices: readonly FleetNotice[],
  notice: FleetNotice,
): FleetNotice[] {
  if (notices.some((candidate) => candidate.key === notice.key)) {
    return [...notices];
  }
  return [...notices, notice].slice(-fleetNoticeLimit);
}

export type DrawerItem = NotificationItem | FleetNotice;

export function feedOf<T extends { key: string; at: number }>(items: readonly T[]): T[] {
  const unique = new Map<string, T>();
  for (const item of items) {
    if (!unique.has(item.key)) {
      unique.set(item.key, item);
    }
  }
  return [...unique.values()].sort((left, right) => right.at - left.at);
}

export function bodyOfNotification(item: ToastItem): string {
  switch (item.kind) {
    case "approval":
      return item.subject;
    case "pullRequestMerged":
      return `#${item.number}`;
    case "turnFinished":
      return "";
    case "sessionNotice":
      return "";
  }
}

const toastTitleKeys = {
  approval: "notifications.kind.approval",
  pullRequestMerged: "notifications.kind.pullRequestMerged",
  turnFinished: "notifications.kind.turnFinished",
} as const;

export function toastTitleKey(item: ToastItem): MessageKey {
  return item.kind === "sessionNotice" ? item.title : toastTitleKeys[item.kind];
}

export function unreadCount(items: readonly { key: string }[], read: ReadonlySet<string>): number {
  return items.filter((item) => !read.has(item.key)).length;
}

export function markRead(read: ReadonlySet<string>, keys: readonly string[]): Set<string> {
  return new Set([...read, ...keys]);
}

export function markAllRead(
  read: ReadonlySet<string>,
  items: readonly { key: string }[],
): Set<string> {
  return markRead(
    read,
    items.map((item) => item.key),
  );
}

export const announcedLimit = 500;

export function announcePending<T extends { key: string }>(
  announced: Set<string>,
  items: readonly T[],
): T[] {
  const fresh = items.filter((item) => !announced.has(item.key));
  for (const item of fresh) {
    announced.add(item.key);
  }
  forgetOldest(announced, announcedLimit);
  return fresh;
}

function forgetOldest(keys: Set<string>, limit: number) {
  for (const key of keys) {
    if (keys.size <= limit) {
      return;
    }
    keys.delete(key);
  }
}

export function liveToasts(toasts: readonly ToastEntry[], now: number): ToastEntry[] {
  return toasts.filter((toast) => now - toast.shownAt < toastLifetimeMilliseconds);
}

export function enqueueToast(
  toasts: readonly ToastEntry[],
  item: ToastItem,
  now: number,
): ToastEntry[] {
  const live = liveToasts(toasts, now);
  if (live.some((toast) => toast.item.key === item.key)) {
    return live;
  }
  return [...live, { item, shownAt: now }];
}

export function dismissToast(toasts: readonly ToastEntry[], key: string): ToastEntry[] {
  return toasts.filter((toast) => toast.item.key !== key);
}

export function visibleToasts(
  toasts: readonly ToastEntry[],
  now: number,
): { shown: ToastEntry[]; hidden: number } {
  const live = liveToasts(toasts, now);
  const shown = live.slice(-toastLimit).reverse();
  return { shown, hidden: live.length - shown.length };
}

export const builtinNotices = [
  "approval",
  "turn.finished",
  "send.failed",
  "send.refused",
  "pr.merged",
  "provider.fallback",
] as const;

export type BuiltinNotice = (typeof builtinNotices)[number];

export function isNoticeMuted(muted: readonly string[], category: BuiltinNotice): boolean {
  return muted.includes(category);
}

const quietHoursStart = 22;
const quietHoursEnd = 8;

export function isQuietHour(at: number): boolean {
  const hour = new Date(at).getHours();
  return hour >= quietHoursStart || hour < quietHoursEnd;
}
