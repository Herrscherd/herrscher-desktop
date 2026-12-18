import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { EventFrame } from "./eventFrame";
import type { NoticeArg } from "./health";
import {
  announcedLimit,
  announcePending,
  appendFleetNotice,
  approvalNotifications,
  bodyOfNotification,
  dismissToast,
  enqueueToast,
  type FleetNotice,
  feedOf,
  fleetNoticeLimit,
  fleetNoticeOf,
  isNoticeMuted,
  isQuietHour,
  markAllRead,
  markRead,
  type NotificationItem,
  pullRequestMergedOf,
  type ReplyState,
  type SessionNotice,
  sessionNoticeOf,
  sessionPullRequestMergedCode,
  type ToastEntry,
  type ToastItem,
  toastLifetimeMilliseconds,
  toastTitleKey,
  turnFinishedOf,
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

function mergedNotice(number: string) {
  return {
    code: sessionPullRequestMergedCode,
    args: [
      { name: "Name", value: "fix-auth" },
      { name: "Number", value: number },
    ],
  };
}

function merged(number: string): ToastItem {
  const item = pullRequestMergedOf("fix-auth", mergedNotice(number), now);
  if (item === null) {
    throw new Error("no pull request item");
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
    const announced = new Set<string>();
    let toasts: ToastEntry[] = [];
    const announcements: NotificationItem[] = [];
    for (const readAt of reads) {
      const fresh = announcePending(announced, [item]);
      announcements.push(...fresh);
      toasts = fresh.reduce((queue, next) => enqueueToast(queue, next, readAt), toasts);
    }
    expect(announcements).toEqual([item]);
    expect(visibleToasts(toasts, now).shown.map((toast) => toast.item.key)).toEqual([
      "approval:a1",
    ]);
    expect(visibleToasts(toasts, now + 15_000).shown).toEqual([]);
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

describe("pull request merged notices", () => {
  it("reads the number of the merged pull request from its notice", () => {
    expect(pullRequestMergedOf("fix-auth", mergedNotice("12"), now)).toEqual({
      kind: "pullRequestMerged",
      key: "pullRequestMerged:fix-auth:12",
      session: "fix-auth",
      at: now,
      number: "12",
    });
  });

  it("ignores other notices, a missing notice and a notice without its number", () => {
    expect(
      pullRequestMergedOf("fix-auth", { code: sessionPullRequestMergedCode + 1, args: [] }, now),
    ).toBeNull();
    expect(pullRequestMergedOf("fix-auth", null, now)).toBeNull();
    expect(
      pullRequestMergedOf("fix-auth", { code: sessionPullRequestMergedCode, args: [] }, now),
    ).toBeNull();
  });

  it("titles its toast by kind and shows its number", () => {
    expect(toastTitleKey(merged("12"))).toBe("notifications.kind.pullRequestMerged");
    expect(toastTitleKey(pending("a1"))).toBe("notifications.kind.approval");
    expect(bodyOfNotification(merged("12"))).toBe("#12");
  });

  it("keeps one toast per merged pull request", () => {
    const queued = enqueueToast([], merged("12"), now);
    expect(enqueueToast(queued, merged("12"), now + 1000)).toHaveLength(1);
    expect(enqueueToast(queued, merged("13"), now + 1000)).toHaveLength(2);
  });
});

function finishedTurn(seq = 7, outcome: ReplyState["outcome"] = null): ToastItem {
  const item = turnFinishedOf("fix-auth", { done: true, outcome, seq }, now);
  if (item === null) {
    throw new Error("no turn item");
  }
  return item;
}

describe("quiet hours", () => {
  const at = (hour: number, minute: number) => new Date(2026, 11, 7, hour, minute).getTime();

  it("shows a notice at 21:59", () => {
    expect(isQuietHour(at(21, 59))).toBe(false);
  });

  it("hides a notice from 22:00", () => {
    expect(isQuietHour(at(22, 0))).toBe(true);
  });

  it("hides a notice up to 07:59", () => {
    expect(isQuietHour(at(7, 59))).toBe(true);
  });

  it("shows a notice from 08:00", () => {
    expect(isQuietHour(at(8, 0))).toBe(false);
  });
});

describe("turn finished notices", () => {
  it("announces a completed turn under the key of its sequence", () => {
    expect(turnFinishedOf("fix-auth", { done: true, outcome: null, seq: 7 }, now)).toEqual({
      kind: "turnFinished",
      key: "turnFinished:fix-auth:7",
      session: "fix-auth",
      at: now,
    });
  });

  it("announces a failed turn, which still ends", () => {
    expect(finishedTurn(7, "failed").key).toBe("turnFinished:fix-auth:7");
  });

  it("ignores a reply still streaming and a turn the user interrupted", () => {
    expect(turnFinishedOf("fix-auth", { done: false, outcome: null, seq: 7 }, now)).toBeNull();
    expect(
      turnFinishedOf("fix-auth", { done: true, outcome: "interrupted", seq: 7 }, now),
    ).toBeNull();
  });

  it("keeps one toast per finished turn", () => {
    const queued = enqueueToast([], finishedTurn(7), now);
    expect(enqueueToast(queued, finishedTurn(7), now + 1000)).toHaveLength(1);
    expect(enqueueToast(queued, finishedTurn(8), now + 1000)).toHaveLength(2);
  });

  it("titles its toast by kind and has no body", () => {
    expect(toastTitleKey(finishedTurn())).toBe("notifications.kind.turnFinished");
    expect(bodyOfNotification(finishedTurn())).toBe("");
  });

  it("silences only the finished-turn category when it is muted", () => {
    expect(isNoticeMuted(["turn.finished"], "turn.finished")).toBe(true);
    expect(isNoticeMuted(["turn.finished"], "pr.merged")).toBe(false);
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

describe("session notices of the provider fallback", () => {
  function sessionItem(code: number, args: NoticeArg[]): SessionNotice {
    const item = sessionNoticeOf("fix-auth", noticeFrame("fix-auth", 9, code, args), now);
    if (item === null) {
      throw new Error("no session notice item");
    }
    return item;
  }

  it.each([
    [
      106,
      [arg("Vendor", "anthropic"), arg("Model", "haiku")],
      "notifications.fleet.vendorDown",
      "agents.notice.vendorDown",
      { vendor: "anthropic", model: "haiku" },
    ],
    [
      107,
      [arg("Vendor", "anthropic"), arg("FallbackVendor", "openai")],
      "notifications.fleet.fallbackDown",
      "agents.notice.fallbackDown",
      { vendor: "anthropic", fallbackvendor: "openai" },
    ],
  ])(
    "announces code %i on its session with its title, message and parameters",
    (code, args, title, detail, params) => {
      expect(sessionItem(code, args)).toEqual({
        kind: "sessionNotice",
        key: "sessionNotice:fix-auth:9",
        session: "fix-auth",
        at: now,
        title,
        detail,
        params,
      });
      expect(toastTitleKey(sessionItem(code, args))).toBe(title);
    },
  );

  it("translates the message of the announcement with its parameters", () => {
    const item = sessionItem(106, [arg("Vendor", "anthropic"), arg("Model", "haiku")]);
    expect(translator("fr")(item.detail, item.params)).toBe(
      "Le fournisseur anthropic est en panne : une nouvelle session démarre sur le modèle de repli haiku",
    );
  });

  it("ignores the other codes, and the vendor codes sent without a session", () => {
    expect(
      sessionNoticeOf("fix-auth", noticeFrame("fix-auth", 1, 62, [arg("Number", "9")]), now),
    ).toBeNull();
    expect(fleetNoticeOf(noticeFrame("", 1, 106, [arg("Vendor", "anthropic")]), now)).toBeNull();
  });
});

describe("fleet notices", () => {
  it.each([
    [
      125,
      [arg("Host", "mac")],
      "notifications.fleet.hostOffline",
      "err",
      "notifications.fleet.hostOffline.detail",
      { host: "mac" },
    ],
    [
      126,
      [arg("Backend", "claude"), arg("Account", "work"), arg("Percent", "92")],
      "notifications.fleet.quotaLow",
      "warn",
      "notifications.fleet.quotaLow.detail",
      { backend: "claude", account: "work", percent: "92" },
    ],
    [
      127,
      [arg("Key", "deploy-prod")],
      "notifications.fleet.skillPending",
      "warn",
      "notifications.fleet.skillPending.detail",
      { key: "deploy-prod" },
    ],
    [
      128,
      [arg("Name", "herrscher"), arg("Number", "716")],
      "notifications.fleet.checksRed",
      "err",
      "notifications.fleet.checksRed.detail",
      { name: "herrscher", number: "716" },
    ],
  ])("maps code %i to its title, tone and detail", (code, args, title, tone, detail, params) => {
    expect(fleetNoticeOf(noticeFrame("", 7, code, args), 100)).toMatchObject({
      kind: "fleet",
      at: 100,
      title,
      tone,
      detail,
      params,
    });
  });

  it("ignores a notice that belongs to a session", () => {
    expect(fleetNoticeOf(noticeFrame("other", 1, 125, [arg("Host", "mac")]), 100)).toBeNull();
  });

  it("ignores a session-less notice whose code is not a fleet code", () => {
    expect(fleetNoticeOf(noticeFrame("", 1, 62, [arg("Number", "9")]), 100)).toBeNull();
  });

  it("falls back to the unknown message when an argument of the notice is missing", () => {
    const notice = fleetNoticeOf(noticeFrame("", 1, 126, [arg("Backend", "claude")]), 100);
    expect(notice).toMatchObject({
      title: "notifications.fleet.quotaLow",
      detail: "health.notice.unknown",
      params: { code: 126 },
    });
  });

  it("keeps one entry for a notice the feed replays", () => {
    const first = fleetNoticeOf(noticeFrame("", 3, 125, [arg("Host", "mac")]), 100);
    const replay = fleetNoticeOf(noticeFrame("", 3, 125, [arg("Host", "mac")]), 200);
    expect(first).not.toBeNull();
    expect(replay?.key).toBe(first?.key);
    const notices = appendFleetNotice(
      appendFleetNotice([], first as FleetNotice),
      replay as FleetNotice,
    );
    expect(notices).toHaveLength(1);
  });

  it("keeps two entries for the same host offline sent at two sequence numbers", () => {
    const first = fleetNoticeOf(noticeFrame("", 3, 125, [arg("Host", "mac")]), 100);
    const later = fleetNoticeOf(noticeFrame("", 9, 125, [arg("Host", "mac")]), 900);
    const notices = appendFleetNotice(
      appendFleetNotice([], first as FleetNotice),
      later as FleetNotice,
    );
    expect(notices).toHaveLength(2);
  });

  it("names the session of a checks-red notice from its Name argument", () => {
    const notice = fleetNoticeOf(
      noticeFrame("", 7, 128, [arg("Name", "herrscher"), arg("Number", "716")]),
      100,
    );
    expect(notice?.session).toBe("herrscher");
  });

  it("names no session for a fleet notice that carries none", () => {
    expect(fleetNoticeOf(noticeFrame("", 7, 125, [arg("Host", "mac")]), 100)?.session).toBeNull();
  });

  it("keeps the newest fleet notices up to the limit", () => {
    let notices: FleetNotice[] = [];
    for (let seq = 1; seq <= fleetNoticeLimit + 1; seq++) {
      const notice = fleetNoticeOf(noticeFrame("", seq, 125, [arg("Host", `host-${seq}`)]), seq);
      notices = appendFleetNotice(notices, notice as FleetNotice);
    }
    expect(notices).toHaveLength(fleetNoticeLimit);
    expect(notices[0]?.params).toEqual({ host: "host-2" });
  });
});
