import { describe, expect, it } from "vitest";
import {
  admitsToast,
  approvalNotifications,
  bodyOfNotification,
  dismissToast,
  enqueueToast,
  feedOf,
  groupNotifications,
  inTab,
  markAllRead,
  markRead,
  type NotificationItem,
  recordTurn,
  toastLifetimeMilliseconds,
  toneOfNotification,
  turnHistoryLimit,
  turnKindOf,
  turnNotification,
  unreadCount,
  visibleToasts,
} from "./notifications";
import type { Approval } from "./overview";

const now = new Date(2026, 11, 7, 15, 0).getTime();
const minute = 60_000;

function approval(id: string, session: string, ageMs = 0): Approval {
  return { id, session, tool: "Bash", subject: `cmd ${id}`, ageMs };
}

function completed(session: string, seq: number, at: number): NotificationItem {
  return turnNotification("completed", session, seq, "done", at);
}

function failed(session: string, seq: number, at: number): NotificationItem {
  return turnNotification("failed", session, seq, "boom", at);
}

describe("approvalNotifications", () => {
  it("dates each approval from the read instant minus its age", () => {
    const [item] = approvalNotifications([approval("a1", "fix-auth", 2 * minute)], now);
    expect(item).toEqual({
      kind: "approval",
      key: "approval:a1",
      session: "fix-auth",
      at: now - 2 * minute,
      approvalId: "a1",
      tool: "Bash",
      subject: "cmd a1",
    });
  });
});

describe("turnNotification", () => {
  it("keys a turn by session and sequence number", () => {
    expect(turnNotification("failed", "fix-auth", 42, "boom", now).key).toBe("turn:fix-auth:42");
  });
});

describe("recordTurn", () => {
  it("ignores a turn already recorded", () => {
    const first = completed("fix-auth", 1, now);
    expect(recordTurn([first], first)).toHaveLength(1);
  });

  it("keeps the newest turns up to the history limit", () => {
    let turns: NotificationItem[] = [];
    for (let seq = 1; seq <= turnHistoryLimit + 5; seq += 1) {
      turns = recordTurn(turns, completed("fix-auth", seq, now));
    }
    expect(turns).toHaveLength(turnHistoryLimit);
    expect(turns[0]?.key).toBe(`turn:fix-auth:${turnHistoryLimit + 5}`);
  });
});

describe("feedOf", () => {
  it("merges approvals and turns, drops duplicate keys and sorts newest first", () => {
    const older = completed("fix-auth", 1, now - 5 * minute);
    const newer = failed("fix-auth", 2, now - minute);
    const pending = approvalNotifications([approval("a1", "fix-auth", 0)], now);
    const feed = feedOf(pending, [older, newer, older]);
    expect(feed.map((item) => item.key)).toEqual([
      "approval:a1",
      "turn:fix-auth:2",
      "turn:fix-auth:1",
    ]);
  });
});

describe("inTab", () => {
  const items = [
    ...approvalNotifications([approval("a1", "fix-auth")], now),
    completed("fix-auth", 1, now),
    failed("fix-auth", 2, now),
  ];

  it("keeps everything on the all tab", () => {
    expect(inTab(items, "all")).toHaveLength(3);
  });

  it("keeps only approvals on the todo tab", () => {
    expect(inTab(items, "todo").map((item) => item.kind)).toEqual(["approval"]);
  });

  it("keeps only failed turns on the failures tab", () => {
    expect(inTab(items, "failures").map((item) => item.kind)).toEqual(["failed"]);
  });
});

describe("unread", () => {
  const items = [
    completed("fix-auth", 1, now),
    completed("fix-auth", 2, now),
    completed("fix-auth", 3, now),
  ];

  it("counts items whose key is not read", () => {
    expect(unreadCount(items, markRead(new Set(), ["turn:fix-auth:1"]))).toBe(2);
  });

  it("marks every item read at once", () => {
    expect(unreadCount(items, markAllRead(new Set(), items))).toBe(0);
  });
});

describe("groupNotifications", () => {
  it("puts items younger than an hour and every pending approval in the recent group", () => {
    const feed = feedOf(
      approvalNotifications([approval("old", "fix-auth", 3 * 60 * minute)], now),
      [completed("fix-auth", 1, now - 59 * minute), completed("fix-auth", 2, now - 61 * minute)],
    );
    const groups = groupNotifications(feed, now);
    expect(groups.recent.map((item) => item.key)).toEqual(["turn:fix-auth:1", "approval:old"]);
    expect(groups.earlier.map((item) => item.key)).toEqual(["turn:fix-auth:2"]);
  });

  it("drops older items that happened before today", () => {
    const yesterday = new Date(2026, 11, 6, 23, 30).getTime();
    const groups = groupNotifications([completed("fix-auth", 1, yesterday)], now);
    expect(groups).toEqual({ recent: [], earlier: [] });
  });
});

describe("toast queue", () => {
  const first = completed("fix-auth", 1, now);
  const second = failed("fix-auth", 2, now);

  it("lets only approvals through while do not disturb is on", () => {
    expect(admitsToast(first, true)).toBe(false);
    expect(admitsToast(failed("fix-auth", 3, now), true)).toBe(false);
    const [pending] = approvalNotifications([approval("a1", "fix-auth")], now);
    expect(pending && admitsToast(pending, true)).toBe(true);
    expect(admitsToast(first, false)).toBe(true);
  });

  it("queues nothing while do not disturb filters a turn", () => {
    expect(enqueueToast([], first, now, true)).toEqual([]);
  });

  it("does not queue the same item twice", () => {
    const queued = enqueueToast([], first, now, false);
    expect(enqueueToast(queued, first, now + 1000, false)).toHaveLength(1);
  });

  it("drops toasts after their lifetime", () => {
    const queued = enqueueToast([], first, now, false);
    expect(enqueueToast(queued, second, now + toastLifetimeMilliseconds, false)).toEqual([
      { item: second, shownAt: now + toastLifetimeMilliseconds },
    ]);
  });

  it("shows the newest three and counts the others", () => {
    let queue = enqueueToast([], completed("fix-auth", 1, now), now, false);
    queue = enqueueToast(queue, completed("fix-auth", 2, now + 1), now + 1, false);
    queue = enqueueToast(queue, completed("fix-auth", 3, now + 2), now + 2, false);
    queue = enqueueToast(queue, completed("fix-auth", 4, now + 3), now + 3, false);
    queue = enqueueToast(queue, completed("fix-auth", 5, now + 4), now + 4, false);
    const view = visibleToasts(queue, now + 4);
    expect(view.shown.map((toast) => toast.item.key)).toEqual([
      "turn:fix-auth:5",
      "turn:fix-auth:4",
      "turn:fix-auth:3",
    ]);
    expect(view.hidden).toBe(2);
  });

  it("counts no hidden toast when three or fewer are live", () => {
    const queue = enqueueToast([], first, now, false);
    expect(visibleToasts(queue, now)).toEqual({
      shown: [{ item: first, shownAt: now }],
      hidden: 0,
    });
  });

  it("removes a dismissed toast by key", () => {
    const queue = enqueueToast([], first, now, false);
    expect(dismissToast(queue, first.key)).toEqual([]);
  });
});

describe("turnKindOf", () => {
  it("maps a reply outcome to the notification kind", () => {
    expect(turnKindOf(null)).toBe("completed");
    expect(turnKindOf("failed")).toBe("failed");
    expect(turnKindOf("interrupted")).toBe("stopped");
  });
});

describe("notification presentation", () => {
  function pendingItem(): NotificationItem {
    const [item] = approvalNotifications([approval("a1", "fix-auth")], now);
    if (item === undefined) {
      throw new Error("no approval item");
    }
    return item;
  }

  it("tints an approval warn, a failed turn err and a finished turn neutral", () => {
    expect(toneOfNotification(pendingItem())).toBe("warn");
    expect(toneOfNotification(failed("fix-auth", 2, now))).toBe("err");
    expect(toneOfNotification(completed("fix-auth", 1, now))).toBe("neutral");
  });

  it("shows the subject of an approval and the text of a turn", () => {
    expect(bodyOfNotification(pendingItem())).toBe("cmd a1");
    expect(bodyOfNotification(completed("fix-auth", 1, now))).toBe("done");
  });
});
