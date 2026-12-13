import { describe, expect, it } from "vitest";
import {
  announcePending,
  approvalNotifications,
  bodyOfNotification,
  builtinNotices,
  dismissToast,
  enqueueToast,
  feedOf,
  isNoticeMuted,
  markAllRead,
  markRead,
  type NotificationItem,
  type ToastEntry,
  toastLifetimeMilliseconds,
  unreadCount,
  visibleToasts,
} from "./notifications";
import type { Approval } from "./overview";

const now = new Date(2026, 11, 7, 15, 0).getTime();
const minute = 60_000;

function approval(id: string, session: string, ageMs = 0): Approval {
  return { id, session, tool: "Bash", subject: `cmd ${id}`, ageMs };
}

function pending(id: string, session = "fix-auth", at = now): NotificationItem {
  const [item] = approvalNotifications([approval(id, session, now - at)], now);
  if (item === undefined) {
    throw new Error("no approval item");
  }
  return item;
}

describe("approvalNotifications", () => {
  it("dates each approval from the read instant minus its age", () => {
    const [item] = approvalNotifications([approval("a1", "fix-auth", 2 * minute)], now);
    expect(item).toEqual({
      key: "approval:a1",
      session: "fix-auth",
      at: now - 2 * minute,
      approvalId: "a1",
      tool: "Bash",
      subject: "cmd a1",
    });
  });
});

describe("feedOf", () => {
  it("drops duplicate keys and sorts newest first", () => {
    const older = approvalNotifications([approval("a1", "fix-auth", 5 * minute)], now);
    const newer = approvalNotifications([approval("a2", "fix-auth", minute)], now);
    const feed = feedOf([...older, ...newer, ...older]);
    expect(feed.map((item) => item.key)).toEqual(["approval:a2", "approval:a1"]);
  });
});

describe("unread", () => {
  const items = [pending("a1"), pending("a2"), pending("a3")];

  it("counts items whose key is not read", () => {
    expect(unreadCount(items, markRead(new Set(), ["approval:a1"]))).toBe(2);
  });

  it("marks every item read at once", () => {
    expect(unreadCount(items, markAllRead(new Set(), items))).toBe(0);
  });
});

describe("toast queue", () => {
  const first = pending("a1");
  const second = pending("a2");

  it("does not queue the same item twice", () => {
    const queued = enqueueToast([], first, now);
    expect(enqueueToast(queued, first, now + 1000)).toHaveLength(1);
  });

  it("drops toasts after their lifetime", () => {
    const queued = enqueueToast([], first, now);
    expect(enqueueToast(queued, second, now + toastLifetimeMilliseconds)).toEqual([
      { item: second, shownAt: now + toastLifetimeMilliseconds },
    ]);
  });

  it("shows the newest three and counts the others", () => {
    let queue = enqueueToast([], pending("a1"), now);
    queue = enqueueToast(queue, pending("a2"), now + 1);
    queue = enqueueToast(queue, pending("a3"), now + 2);
    queue = enqueueToast(queue, pending("a4"), now + 3);
    queue = enqueueToast(queue, pending("a5"), now + 4);
    const view = visibleToasts(queue, now + 4);
    expect(view.shown.map((toast) => toast.item.key)).toEqual([
      "approval:a5",
      "approval:a4",
      "approval:a3",
    ]);
    expect(view.hidden).toBe(2);
  });

  it("counts no hidden toast when three or fewer are live", () => {
    const queue = enqueueToast([], first, now);
    expect(visibleToasts(queue, now)).toEqual({
      shown: [{ item: first, shownAt: now }],
      hidden: 0,
    });
  });

  it("removes a dismissed toast by key", () => {
    const queue = enqueueToast([], first, now);
    expect(dismissToast(queue, first.key)).toEqual([]);
  });
});

describe("announcePending", () => {
  it("announces a request still waiting on each read only once, after its toast expires", () => {
    const item = pending("a1");
    const reads = [0, 5_000, 10_000, 15_000].map((offset) => now + offset);
    let announced: ReadonlySet<string> = new Set();
    let toasts: ToastEntry[] = [];
    const announcements: NotificationItem[] = [];
    for (const readAt of reads) {
      const step = announcePending(announced, [item]);
      announced = step.announced;
      announcements.push(...step.fresh);
      toasts = step.fresh.reduce((queue, fresh) => enqueueToast(queue, fresh, readAt), toasts);
    }
    expect(announcements).toEqual([item]);
    expect(visibleToasts(toasts, now).shown.map((toast) => toast.item.key)).toEqual([
      "approval:a1",
    ]);
    expect(visibleToasts(toasts, now + 15_000).shown).toEqual([]);
  });
});

describe("notification presentation", () => {
  it("shows the subject of an approval", () => {
    expect(bodyOfNotification(pending("a1"))).toBe("cmd a1");
  });
});

describe("muted built-in notices", () => {
  it("silences only the category it names", () => {
    expect(isNoticeMuted(["send.failed"], "send.failed")).toBe(true);
    expect(isNoticeMuted(["send.failed"], "send.refused")).toBe(false);
    expect(isNoticeMuted([], "approval")).toBe(false);
  });

  it("knows the approval and both send categories", () => {
    expect([...builtinNotices]).toEqual(["approval", "send.failed", "send.refused"]);
  });
});
