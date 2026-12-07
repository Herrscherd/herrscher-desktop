import type { TurnOutcome } from "./eventFrame";
import type { Approval } from "./overview";
import { startOfDay } from "./time";

export type TurnKind = "completed" | "failed" | "stopped";
export type NotificationKind = "approval" | TurnKind;
export type NotificationTab = "all" | "todo" | "failures";
export type NotificationTone = "neutral" | "warn" | "err";

export type NotificationItem =
  | {
      kind: "approval";
      key: string;
      session: string;
      at: number;
      approvalId: string;
      tool: string;
      subject: string;
    }
  | {
      kind: TurnKind;
      key: string;
      session: string;
      at: number;
      text: string;
    };

export interface ToastEntry {
  item: NotificationItem;
  shownAt: number;
}

export interface NotificationGroups {
  recent: NotificationItem[];
  earlier: NotificationItem[];
}

export const recentWindowMilliseconds = 60 * 60 * 1000;
export const toastLifetimeMilliseconds = 6000;
export const toastLimit = 3;
export const turnHistoryLimit = 50;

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

export function turnKindOf(outcome: TurnOutcome | null): TurnKind {
  switch (outcome) {
    case null:
      return "completed";
    case "failed":
      return "failed";
    case "interrupted":
      return "stopped";
  }
}

export function turnNotification(
  kind: TurnKind,
  session: string,
  seq: number,
  text: string,
  at: number,
): NotificationItem {
  return { kind, key: `turn:${session}:${seq}`, session, at, text };
}

export function recordTurn(
  turns: readonly NotificationItem[],
  item: NotificationItem,
): NotificationItem[] {
  if (turns.some((turn) => turn.key === item.key)) {
    return [...turns];
  }
  return [item, ...turns].slice(0, turnHistoryLimit);
}

export function feedOf(
  approvals: readonly NotificationItem[],
  turns: readonly NotificationItem[],
): NotificationItem[] {
  const unique = new Map<string, NotificationItem>();
  for (const item of [...approvals, ...turns]) {
    if (!unique.has(item.key)) {
      unique.set(item.key, item);
    }
  }
  return [...unique.values()].sort((left, right) => right.at - left.at);
}

export function toneOfNotification(item: NotificationItem): NotificationTone {
  if (item.kind === "approval") {
    return "warn";
  }
  return item.kind === "failed" ? "err" : "neutral";
}

export function bodyOfNotification(item: NotificationItem): string {
  return item.kind === "approval" ? item.subject : item.text;
}

export function inTab(
  items: readonly NotificationItem[],
  tab: NotificationTab,
): NotificationItem[] {
  switch (tab) {
    case "all":
      return [...items];
    case "todo":
      return items.filter((item) => item.kind === "approval");
    case "failures":
      return items.filter((item) => item.kind === "failed");
  }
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

export function groupNotifications(
  items: readonly NotificationItem[],
  now: number,
): NotificationGroups {
  const today = startOfDay(new Date(now));
  const groups: NotificationGroups = { recent: [], earlier: [] };
  for (const item of items) {
    if (item.kind === "approval" || now - item.at < recentWindowMilliseconds) {
      groups.recent.push(item);
    } else if (item.at >= today) {
      groups.earlier.push(item);
    }
  }
  return groups;
}

export function admitsToast(item: NotificationItem, doNotDisturb: boolean): boolean {
  return !doNotDisturb || item.kind === "approval";
}

export function liveToasts(toasts: readonly ToastEntry[], now: number): ToastEntry[] {
  return toasts.filter((toast) => now - toast.shownAt < toastLifetimeMilliseconds);
}

export function enqueueToast(
  toasts: readonly ToastEntry[],
  item: NotificationItem,
  now: number,
  doNotDisturb: boolean,
): ToastEntry[] {
  const live = liveToasts(toasts, now);
  if (!admitsToast(item, doNotDisturb) || live.some((toast) => toast.item.key === item.key)) {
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
