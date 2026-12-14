import type { TurnOutcome } from "./eventFrame";
import type { Notice } from "./health";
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

export type ToastItem = NotificationItem | PullRequestMerged | TurnFinished;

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

export function feedOf(approvals: readonly NotificationItem[]): NotificationItem[] {
  const unique = new Map<string, NotificationItem>();
  for (const item of approvals) {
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
  }
}

const toastTitleKeys = {
  approval: "notifications.kind.approval",
  pullRequestMerged: "notifications.kind.pullRequestMerged",
  turnFinished: "notifications.kind.turnFinished",
} as const;

export function toastTitleKey(item: ToastItem): (typeof toastTitleKeys)[ToastItem["kind"]] {
  return toastTitleKeys[item.kind];
}

export function unreadCount(items: readonly NotificationItem[], read: ReadonlySet<string>): number {
  return items.filter((item) => !read.has(item.key)).length;
}

export function markRead(read: ReadonlySet<string>, keys: readonly string[]): Set<string> {
  return new Set([...read, ...keys]);
}

export function markAllRead(
  read: ReadonlySet<string>,
  items: readonly NotificationItem[],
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
