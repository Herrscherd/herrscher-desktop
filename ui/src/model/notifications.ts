import type { Approval } from "./overview";

export interface NotificationItem {
  key: string;
  session: string;
  at: number;
  approvalId: string;
  tool: string;
  subject: string;
}

export interface ToastEntry {
  item: NotificationItem;
  shownAt: number;
}

export const toastLifetimeMilliseconds = 6000;
export const toastLimit = 3;

export function approvalNotifications(
  approvals: readonly Approval[],
  readAt: number,
): NotificationItem[] {
  return approvals.map((approval) => ({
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

export function bodyOfNotification(item: NotificationItem): string {
  return item.subject;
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

export function announcePending(
  announced: ReadonlySet<string>,
  items: readonly NotificationItem[],
): { fresh: NotificationItem[]; announced: Set<string> } {
  const fresh = items.filter((item) => !announced.has(item.key));
  const next = new Set(announced);
  for (const item of fresh) {
    next.add(item.key);
  }
  return { fresh, announced: next };
}

export function liveToasts(toasts: readonly ToastEntry[], now: number): ToastEntry[] {
  return toasts.filter((toast) => now - toast.shownAt < toastLifetimeMilliseconds);
}

export function enqueueToast(
  toasts: readonly ToastEntry[],
  item: NotificationItem,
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

export const builtinNotices = ["approval", "send.failed", "send.refused"] as const;

export type BuiltinNotice = (typeof builtinNotices)[number];

export function isNoticeMuted(muted: readonly string[], category: BuiltinNotice): boolean {
  return muted.includes(category);
}
