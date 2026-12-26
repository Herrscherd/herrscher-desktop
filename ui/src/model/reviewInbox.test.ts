import { describe, expect, it } from "vitest";
import { standingOf } from "./agentReview";
import {
  type InboxEntry,
  type InboxTab,
  inboxGroups,
  inboxTabCount,
  offeredTabs,
  parseInbox,
} from "./reviewInbox";

const row = {
  host: "",
  session: "protocole",
  number: 286,
  url: "https://github.com/o/r/pull/286",
  draft: false,
  merge: "clean",
  checks: "passed",
  author: "lea",
  latestReview: "",
  awaitsUser: false,
};

const review = { session: "relecture", agent: "Grok 4", state: "changes", at: "", stale: false };

function inbox(...rows: Record<string, unknown>[]): InboxEntry[] {
  return parseInbox(JSON.stringify(rows.map((fields) => ({ ...row, ...fields })))) ?? [];
}

function shape(entries: InboxEntry[], tab: InboxTab): [string, number[]][] {
  return inboxGroups(entries, tab).map((group) => [
    group.kind,
    group.entries.map((entry) => entry.number),
  ]);
}

describe("parseInbox", () => {
  it("reads a row of the daemon and leaves what it does not say unknown", () => {
    expect(inbox({})).toEqual([
      {
        session: "protocole",
        number: 286,
        title: "",
        author: "lea",
        headSha: "",
        mine: null,
        added: null,
        removed: null,
        checks: "passed",
        awaitsUser: false,
        review: null,
      },
    ]);
  });

  it("dit périmée une relecture qui porte sur un ancien commit de sa pull request", () => {
    const standings = inbox(
      { number: 1, headSha: "43501bf", review: { ...review, commit: "9e9c77d" } },
      { number: 2, headSha: "43501bf", review: { ...review, commit: "43501bf" } },
    ).map((entry) => entry.review && standingOf(entry.review, entry.headSha));
    expect(standings).toEqual(["stale", "changes"]);
  });

  it("drops a row that names no session or no pull request", () => {
    expect(
      inbox({ session: "" }, { number: 0 }, { number: 41 }).map((entry) => entry.number),
    ).toEqual([41]);
  });

  it("refuses a reply that is not a list", () => {
    expect(parseInbox('{"rows":[]}')).toBeNull();
    expect(parseInbox("not json")).toBeNull();
  });
});

describe("inbox tabs", () => {
  const entries = inbox(
    { number: 1, awaitsUser: true, mine: true, review },
    { number: 2, awaitsUser: true, mine: false },
    { number: 3, mine: false, review },
    { number: 4, mine: true, review: { ...review, state: "running" } },
    { number: 5, mine: false },
  );

  it("puts what waits for the user first, then what an agent has judged", () => {
    expect(shape(entries, "waiting")).toEqual([
      ["waiting", [1, 2]],
      ["reviewed", [3]],
    ]);
  });

  it("shows a pull request nobody has judged only among all of them or among mine", () => {
    expect(shape(entries, "all")).toEqual([
      ["waiting", [1, 2]],
      ["reviewed", [3]],
      ["other", [4, 5]],
    ]);
    expect(shape(entries, "mine")).toEqual([
      ["waiting", [1]],
      ["other", [4]],
    ]);
  });

  it("counts only what waits for the user as left to review", () => {
    expect(inboxTabCount(entries, "waiting")).toBe(2);
    expect(inboxTabCount(entries, "mine")).toBe(2);
  });

  it("offers the tab of my pull requests only when the daemon tells whose they are", () => {
    expect(offeredTabs(entries)).toEqual(["waiting", "mine", "all"]);
    expect(offeredTabs(inbox({}))).toEqual(["waiting", "all"]);
  });
});
