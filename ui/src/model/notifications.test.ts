import { describe, expect, it } from "vitest";
import type { EventFrame } from "./eventFrame";
import type { NoticeArg } from "./health";
import {
  announcedLimit,
  announcePending,
  appendNotification,
  approvalNotifications,
  dismissToast,
  enqueueToast,
  eventOf,
  feedOf,
  filteredNotifications,
  fleetNotificationOf,
  groupedByAge,
  isAudible,
  markAllRead,
  markRead,
  type Notification,
  receivedLimit,
  sessionNotificationOf,
  type ToastEntry,
  toastLifetimeMilliseconds,
  unreadCount,
  visibleToast,
} from "./notifications";
import type { Approval } from "./overview";

const now = new Date(2026, 11, 7, 15, 0).getTime();
const minute = 60_000;

function approval(id: string, session: string, ageMs = 0): Approval {
  return { id, session, tool: "Bash", subject: `cmd ${id}`, ageMs };
}

function pending(id: string, session = "fix-auth", at = now): Notification {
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

  it("shows the newest toast only, and none once it has expired", () => {
    const queue = enqueueToast(enqueueToast([], first, now), second, now + 1);
    expect(visibleToast(queue, now + 1)?.item).toEqual(second);
    expect(visibleToast(queue, now + 1 + toastLifetimeMilliseconds)).toBeNull();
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
    const announced = new Set<string>();
    let toasts: ToastEntry[] = [];
    const announcements: Notification[] = [];
    for (const readAt of reads) {
      const fresh = announcePending(announced, [item]);
      announcements.push(...fresh);
      toasts = fresh.reduce((queue, next) => enqueueToast(queue, next, readAt), toasts);
    }
    expect(announcements).toEqual([item]);
    expect(visibleToast(toasts, now)?.item.key).toBe("approval:a1");
    expect(visibleToast(toasts, now + 15_000)).toBeNull();
  });

  it("keeps only the most recent announced keys, so a forgotten one is announced again", () => {
    const announced = new Set<string>();
    const first = pending("0");
    announcePending(announced, [first]);
    const rest = Array.from({ length: announcedLimit }, (_, index) => pending(String(index + 1)));
    announcePending(announced, rest);
    expect(announced.size).toBe(announcedLimit);
    expect(announced.has(first.key)).toBe(false);
    expect(announcePending(announced, [first])).toEqual([first]);
    expect(announcePending(announced, rest.slice(-1))).toEqual([]);
  });
});

function noticeFrame(session: string, seq: number, code: number, args: NoticeArg[]): EventFrame {
  return {
    t: "notice",
    protocol: null,
    session,
    seq,
    atMs: null,
    value: null,
    notice: { code, args },
  };
}

function arg(name: string, value: string): NoticeArg {
  return { name, value };
}

type Reply = Extract<EventFrame, { t: "reply" }>;

function replyFrame(fields: Partial<Reply> = {}): Reply {
  return {
    t: "reply",
    protocol: null,
    session: "fix-auth",
    seq: 7,
    atMs: null,
    text: "fini",
    done: true,
    outcome: null,
    cost: 0,
    injected: [],
    summary: null,
    ...fields,
  };
}

function kept(item: Notification | null): Notification {
  if (item === null) {
    throw new Error("the frame gave no notification");
  }
  return item;
}

function fleet(seq: number, code: number, ...args: NoticeArg[]): Notification {
  return kept(fleetNotificationOf(noticeFrame("", seq, code, args), now));
}

describe("a finished turn", () => {
  it("is keyed by its sequence and carries its summary", () => {
    const summary = { files: 6, tests: "passed", durationMs: 1000, readyToPush: true } as const;
    expect(sessionNotificationOf(replyFrame({ summary }), now)).toEqual({
      kind: "turnFinished",
      key: "turnFinished:fix-auth:7",
      session: "fix-auth",
      at: now,
      failed: false,
      summary,
    });
  });

  it("is announced when it failed, not while it streams nor when the user interrupted it", () => {
    expect(sessionNotificationOf(replyFrame({ outcome: "failed" }), now)).not.toBeNull();
    expect(sessionNotificationOf(replyFrame({ done: false }), now)).toBeNull();
    expect(sessionNotificationOf(replyFrame({ outcome: "interrupted" }), now)).toBeNull();
  });
});

describe("notices of a session", () => {
  it("reads a merged pull request, one per number", () => {
    const merged = (seq: number) =>
      sessionNotificationOf(noticeFrame("fix-auth", seq, 62, [arg("Number", "12")]), now);
    expect(merged(1)).toEqual({
      kind: "pullRequestMerged",
      key: "pullRequestMerged:fix-auth:12",
      session: "fix-auth",
      at: now,
      number: "12",
      title: "",
    });
    expect(merged(2)?.key).toBe(merged(1)?.key);
    expect(sessionNotificationOf(noticeFrame("fix-auth", 1, 62, []), now)).toBeNull();
  });

  it.each([131, 132])("reads the memory ceiling of code %i", (code) => {
    const args = [arg("Command", "cargo nextest"), arg("Host", "vps"), arg("Limit", "4294967296")];
    expect(sessionNotificationOf(noticeFrame("fix-auth", 3, code, args), now)).toMatchObject({
      kind: "processKilled",
      command: "cargo nextest",
      host: "vps",
      limitBytes: 4294967296,
    });
  });

  it.each([
    [106, [arg("Vendor", "anthropic"), arg("Model", "haiku")], "notifications.fleet.vendorDown"],
    [
      107,
      [arg("Vendor", "anthropic"), arg("FallbackVendor", "openai")],
      "notifications.fleet.fallbackDown",
    ],
  ])("announces the provider outage of code %i on its session", (code, args, title) => {
    expect(sessionNotificationOf(noticeFrame("fix-auth", 9, code, args), now)).toMatchObject({
      kind: "alert",
      key: "sessionNotice:fix-auth:9",
      session: "fix-auth",
      title,
      tone: "err",
    });
  });

  it("ignores any other code", () => {
    expect(sessionNotificationOf(noticeFrame("fix-auth", 9, 1, []), now)).toBeNull();
  });
});

describe("notices of the fleet", () => {
  it.each([
    [125, [arg("Host", "mac")], "notifications.fleet.hostOffline", "err"],
    [
      126,
      [arg("Backend", "claude"), arg("Account", "work"), arg("Percent", "92")],
      "notifications.fleet.quotaLow",
      "warn",
    ],
  ])("maps code %i to its title and tone", (code, args, title, tone) => {
    expect(fleet(7, code, ...args)).toMatchObject({ kind: "alert", session: null, title, tone });
  });

  it("names the session of red checks and counts the failures it is given", () => {
    const named = [arg("Name", "fix-auth"), arg("Number", "286")];
    expect(fleet(7, 128, ...named, arg("Failed", "1"), arg("Total", "412"))).toMatchObject({
      kind: "checksRed",
      session: "fix-auth",
      number: "286",
      failed: 1,
      total: 412,
    });
    expect(fleet(7, 128, ...named)).toMatchObject({ check: "", failed: null, total: null });
  });

  it("ignores the fields the daemon never sends and reads the failing check", () => {
    expect(
      fleet(
        7,
        128,
        arg("Name", "fix-auth"),
        arg("Number", "286"),
        arg("Check", "lint"),
        arg("Test", "x"),
        arg("Platform", "ubuntu"),
      ),
    ).toMatchObject({ kind: "checksRed", check: "lint" });
    expect(
      fleet(7, 128, arg("Name", "fix-auth"), arg("Number", "286"), arg("Check", "lint")),
    ).not.toHaveProperty("platform");
  });

  it("names a pending skill by the only key the daemon sends", () => {
    expect(fleet(7, 127, arg("Key", "deploy"))).toMatchObject({
      kind: "skillPending",
      skill: "deploy",
    });
  });

  it("falls back to an alert when a notice misses the argument that names its subject", () => {
    expect(fleet(1, 128, arg("Number", "286")).kind).toBe("alert");
    expect(fleet(1, 127).kind).toBe("alert");
  });

  it("ignores a notice that belongs to a session, and a code that is not about the fleet", () => {
    expect(fleetNotificationOf(noticeFrame("other", 1, 125, [arg("Host", "mac")]), now)).toBeNull();
    expect(fleetNotificationOf(noticeFrame("", 1, 62, [arg("Number", "9")]), now)).toBeNull();
  });
});

describe("appendNotification", () => {
  const offline = (seq: number) => fleet(seq, 125, arg("Host", "mac"));

  it("keeps one entry for a replayed notice and two for two sequence numbers", () => {
    const once = appendNotification([], offline(3));
    expect(appendNotification(once, offline(3))).toHaveLength(1);
    expect(appendNotification(once, offline(9))).toHaveLength(2);
  });

  it("keeps the newest up to the limit", () => {
    let received: Notification[] = [];
    for (let seq = 1; seq <= receivedLimit + 1; seq += 1) {
      received = appendNotification(received, offline(seq));
    }
    expect(received).toHaveLength(receivedLimit);
    expect(received[0]?.key).toBe(offline(2).key);
  });
});

describe("filteredNotifications", () => {
  const session = (seq: number, code: number, ...args: NoticeArg[]) =>
    kept(sessionNotificationOf(noticeFrame("fix-auth", seq, code, args), now));
  const items = [
    pending("a1"),
    fleet(1, 128, arg("Name", "fix-auth"), arg("Number", "286")),
    kept(sessionNotificationOf(replyFrame(), now)),
    session(2, 62, arg("Number", "285")),
    session(3, 131),
    fleet(4, 127, arg("Key", "deploy")),
    fleet(5, 125, arg("Host", "mac")),
    fleet(6, 126, arg("Backend", "claude"), arg("Account", "work"), arg("Percent", "92")),
  ];

  it.each([
    ["actionable", ["approval", "checksRed", "skillPending"]],
    ["failures", ["checksRed", "processKilled", "alert"]],
    ["pullRequests", ["checksRed", "pullRequestMerged"]],
  ] as const)("keeps the %s ones", (filter, kinds) => {
    expect(filteredNotifications(items, filter).map((item) => item.kind)).toEqual(kinds);
  });

  it("keeps everything without a filter", () => {
    expect(filteredNotifications(items, "all")).toEqual(items);
  });
});

describe("the event a notification belongs to", () => {
  const session = (code: number, ...args: NoticeArg[]) =>
    kept(sessionNotificationOf(noticeFrame("fix-auth", 1, code, args), now));

  it.each<[string, Notification, string]>([
    ["a request", pending("a1"), "approval"],
    ["a finished turn", kept(sessionNotificationOf(replyFrame(), now)), "turn"],
    [
      "a failed turn",
      kept(sessionNotificationOf(replyFrame({ outcome: "failed" }), now)),
      "failure",
    ],
    ["a killed command", session(131), "host"],
    ["a provider outage", session(106, arg("Vendor", "a"), arg("Model", "b")), "quota"],
    ["a merged pull request", session(62, arg("Number", "285")), "pullRequest"],
    ["red checks", fleet(1, 128, arg("Name", "fix-auth"), arg("Number", "286")), "failure"],
    ["a lost host", fleet(2, 125, arg("Host", "mac")), "host"],
    [
      "a low quota",
      fleet(3, 126, arg("Backend", "a"), arg("Account", "b"), arg("Percent", "92")),
      "quota",
    ],
    ["a pending skill", fleet(4, 127, arg("Key", "deploy")), "skill"],
  ])("sorts %s", (_, item, event) => {
    expect(eventOf(item)).toBe(event);
    expect(isAudible(item)).toBe(event === "approval" || event === "failure");
  });
});

describe("groupedByAge", () => {
  const offlineAt = (at: number) =>
    kept(fleetNotificationOf(noticeFrame("", at, 125, [arg("Host", "mac")]), at));

  it("splits the last hour, the rest of the day and the days before, leaving out empty groups", () => {
    const justNow = offlineAt(now - 59 * minute);
    const thisMorning = offlineAt(now - 60 * minute);
    const yesterday = offlineAt(now - 24 * 60 * minute);
    expect(groupedByAge([justNow, thisMorning, yesterday], now)).toEqual([
      { age: "now", items: [justNow] },
      { age: "today", items: [thisMorning] },
      { age: "older", items: [yesterday] },
    ]);
    expect(groupedByAge([yesterday], now).map((group) => group.age)).toEqual(["older"]);
  });

  it("keeps a request that still waits under now, however old it is", () => {
    const waiting = pending("a1", "fix-auth", now - 24 * 60 * minute);
    expect(groupedByAge([waiting], now)).toEqual([{ age: "now", items: [waiting] }]);
  });
});
