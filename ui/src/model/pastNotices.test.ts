import { describe, expect, it } from "vitest";
import type { CommandOutcome } from "../daemon";
import { type Notification, sameAnnouncement } from "./notifications";
import { parsePastAnnouncements, pastAnnouncementsOf, pastNotificationsOf } from "./pastNotices";

const at = "2026-12-07T14:00:00Z";
const atMs = Date.parse(at);

const checksRed = {
  session: "fix-auth",
  at,
  notice: {
    code: 128,
    args: [
      { name: "Name", kind: 1, value: "fix-auth" },
      { name: "Number", kind: 1, value: "286" },
      { name: "Check", kind: 1, value: "lint" },
      { name: "Failed", kind: 1, value: "1" },
      { name: "Total", kind: 1, value: "412" },
    ],
  },
};

const turn = {
  session: "fix-auth",
  at: "2026-12-07T13:00:00Z",
  summary: { files: 2, tests: "passed", duration_ms: 60_000, ready_to_push: true },
};

function listed(...entries: unknown[]): string {
  return JSON.stringify(entries);
}

function replied(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text } };
}

describe("the past announcements of notice list", () => {
  it("reads a notice and a turn summary, each with its instant", () => {
    const parsed = parsePastAnnouncements(listed(checksRed, turn));
    expect(parsed).toEqual([
      {
        session: "fix-auth",
        at: atMs,
        notice: {
          code: 128,
          args: checksRed.notice.args.map(({ name, value }) => ({ name, value })),
        },
        summary: null,
      },
      {
        session: "fix-auth",
        at: Date.parse("2026-12-07T13:00:00Z"),
        notice: null,
        summary: { files: 2, tests: "passed", durationMs: 60_000, readyToPush: true },
      },
    ]);
  });

  it("refuses the whole list when one entry carries neither a notice nor a summary", () => {
    expect(parsePastAnnouncements(listed(checksRed, { session: "x", at }))).toBeNull();
    expect(parsePastAnnouncements("not json")).toBeNull();
    expect(parsePastAnnouncements(JSON.stringify({ session: "x" }))).toBeNull();
  });

  it("keeps nothing from a refused or failed command", () => {
    expect(pastAnnouncementsOf({ ok: true, reply: { kind: "refused", reason: "no" } })).toBeNull();
    expect(
      pastAnnouncementsOf({ ok: false, failure: { code: "command_refused", detail: "" } }),
    ).toBeNull();
    expect(pastAnnouncementsOf(replied(listed(checksRed)))).toHaveLength(1);
  });

  it("turns a checks notice into its red-checks notification, named by the check, with a stable key", () => {
    const [item] = pastNotificationsOf(parsePastAnnouncements(listed(checksRed)) ?? []);
    expect(item).toMatchObject({
      kind: "checksRed",
      session: "fix-auth",
      number: "286",
      check: "lint",
      failed: 1,
      total: 412,
      at: atMs,
      key: `sessionNotice:fix-auth:past:${atMs}:128:fix-auth|286|lint|1|412`,
    });
  });

  it("drops a notice the app does not show and keeps a turn summary as a finished turn", () => {
    const unknown = { session: "s", at, notice: { code: 1, args: [] } };
    const items = pastNotificationsOf(parsePastAnnouncements(listed(unknown, turn)) ?? []);
    expect(items.map((item) => item.kind)).toEqual(["turnFinished"]);
  });
});

describe("sameAnnouncement", () => {
  const live = pastNotificationsOf(
    parsePastAnnouncements(listed(checksRed)) ?? [],
  )[0] as Notification;

  it("matches the same notice received live within a few seconds", () => {
    expect(sameAnnouncement(live, { ...live, key: "live:1", at: atMs + 800 })).toBe(true);
  });

  it("tells apart a different notice or one far apart in time", () => {
    expect(sameAnnouncement(live, { ...live, key: "live:1", at: atMs + 60_000 })).toBe(false);
    expect(
      sameAnnouncement(live, { ...live, key: "live:1", at: atMs, number: "287" } as Notification),
    ).toBe(false);
  });
});

describe("past announcements of one session within the same second", () => {
  it("keeps two different notices of that session, even at the same instant", () => {
    const fallback = {
      code: 107,
      args: [
        { name: "FallbackVendor", kind: 1, value: "openai" },
        { name: "Vendor", kind: 1, value: "anthropic" },
      ],
    };
    const items = pastNotificationsOf(
      parsePastAnnouncements(
        listed(
          { session: "fix-auth", at, notice: checksRed.notice },
          { session: "fix-auth", at, notice: fallback },
        ),
      ) ?? [],
    );
    expect(items.map((item) => item.key)).toHaveLength(2);
    expect(new Set(items.map((item) => item.key)).size).toBe(2);
  });
});
