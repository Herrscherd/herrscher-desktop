import { describe, expect, it } from "vitest";
import type { Reading } from "./listing";
import {
  createMentionCache,
  filterMentions,
  type IssueListing,
  insertMention,
  issueListingArgv,
  type MentionItem,
  type MentionSources,
  mentionItems,
  mentionKeyAction,
  mentionTrigger,
  parseIssueListing,
  pullRequestArgv,
  pullRequestItem,
} from "./mention";
import type { PullRequest } from "./pr";

const failure = { code: "daemon_unreachable" as const, detail: "down" };

function pullRequest(overrides: Partial<PullRequest> = {}): PullRequest {
  return {
    number: 42,
    title: "Add mentions",
    url: "https://example.com/pull/42",
    state: "open",
    draft: false,
    head: "feat/mentions",
    base: "master",
    headSha: "abc123",
    ...overrides,
  };
}

function item(number: number, title: string, kind: MentionItem["kind"] = "issue"): MentionItem {
  return { kind, number, title, state: "open" };
}

function okReading<T>(value: T): Reading<T> {
  return { ok: true, value };
}

function failedReading<T>(): Reading<T> {
  return { ok: false, failure };
}

describe("mentionTrigger", () => {
  it("opens at the start of the value", () => {
    expect(mentionTrigger("#", 1)).toEqual({ start: 0, end: 1, query: "" });
  });

  it("opens after a space and carries the typed query", () => {
    expect(mentionTrigger("fix the bug #12", 15)).toEqual({ start: 12, end: 15, query: "12" });
  });

  it("opens after a newline", () => {
    expect(mentionTrigger("ok\n#fi", 6)).toEqual({ start: 3, end: 6, query: "fi" });
  });

  it("ignores a hash inside a word", () => {
    expect(mentionTrigger("issue#12", 8)).toBeNull();
  });

  it("closes once a second hash is typed", () => {
    expect(mentionTrigger("#a#b", 4)).toBeNull();
  });

  it("reads only up to the caret", () => {
    expect(mentionTrigger("#12 done", 2)).toEqual({ start: 0, end: 2, query: "1" });
    expect(mentionTrigger("#12 done", 4)).toBeNull();
  });

  it("stops at whitespace inside the query", () => {
    expect(mentionTrigger("#12 ", 4)).toBeNull();
  });
});

describe("insertMention", () => {
  it("replaces the trigger text with a plain reference and a trailing space", () => {
    const trigger = mentionTrigger("fix #1", 6);
    expect(trigger).not.toBeNull();
    if (trigger === null) {
      return;
    }
    expect(insertMention("fix #1", trigger, 123)).toEqual({ value: "fix #123 ", caret: 9 });
  });

  it("keeps the text after the caret", () => {
    const value = "see # and more";
    const trigger = mentionTrigger(value, 5);
    expect(trigger).not.toBeNull();
    if (trigger === null) {
      return;
    }
    expect(insertMention(value, trigger, 7)).toEqual({ value: "see #7  and more", caret: 7 });
  });

  it("inserts at the start of an empty draft", () => {
    expect(insertMention("#", { start: 0, end: 1, query: "" }, 5)).toEqual({
      value: "#5 ",
      caret: 3,
    });
  });
});

describe("filterMentions", () => {
  const items = [item(12, "Crash on start"), item(120, "Slow search"), item(7, "Docs")];

  it("returns every item for an empty query", () => {
    expect(filterMentions(items, "  ")).toEqual(items);
  });

  it("matches a number prefix", () => {
    expect(filterMentions(items, "12").map((entry) => entry.number)).toEqual([12, 120]);
  });

  it("matches a title substring regardless of case", () => {
    expect(filterMentions(items, "CRASH").map((entry) => entry.number)).toEqual([12]);
  });

  it("returns nothing when no number or title matches", () => {
    expect(filterMentions(items, "zzz")).toEqual([]);
  });
});

describe("argv", () => {
  it("lists issues through the session issue verb with json output", () => {
    const argv = issueListingArgv("demo");
    expect(argv).toEqual(["session", "issue", "list", "--name=demo", "--json"]);
    expect(argv).not.toContain("herrscher");
  });

  it("reads the pull request through the session pr status verb with json output", () => {
    const argv = pullRequestArgv("demo");
    expect(argv).toEqual(["session", "pr", "status", "--name=demo", "--json"]);
    expect(argv).not.toContain("herrscher");
  });
});

describe("parseIssueListing", () => {
  it("reads the issues and the truncated flag", () => {
    const json = JSON.stringify({
      issues: [{ number: 3, title: "Bug", state: "open", url: "x", author: "a", labels: [] }],
      truncated: true,
    });
    expect(parseIssueListing(json)).toEqual({
      issues: [{ kind: "issue", number: 3, title: "Bug", state: "open" }],
      truncated: true,
    });
  });

  it("maps an unknown state to unknown", () => {
    const json = JSON.stringify({
      issues: [{ number: 3, title: "Bug", state: "weird" }],
      truncated: false,
    });
    expect(parseIssueListing(json)?.issues[0]?.state).toBe("unknown");
  });

  it("skips rows without a positive number", () => {
    const json = JSON.stringify({
      issues: [{ number: 0, title: "none" }, { number: -4, title: "neg" }, { title: "missing" }],
      truncated: false,
    });
    expect(parseIssueListing(json)?.issues).toEqual([]);
  });

  it("refuses a reply without the truncated flag", () => {
    expect(parseIssueListing(JSON.stringify({ issues: [] }))).toBeNull();
  });

  it("refuses a reply whose issues are not a list", () => {
    expect(parseIssueListing(JSON.stringify({ issues: {}, truncated: false }))).toBeNull();
  });

  it("refuses text that is not json", () => {
    expect(parseIssueListing("#12 Bug\topen")).toBeNull();
  });
});

describe("mentionItems", () => {
  const issues: IssueListing = { issues: [item(3, "Bug")], truncated: false };

  it("lists the pull request first, then the issues", () => {
    const sources: MentionSources = {
      pullRequest: okReading(pullRequest()),
      issues: okReading(issues),
    };
    expect(mentionItems(sources).map((entry) => [entry.kind, entry.number])).toEqual([
      ["pullRequest", 42],
      ["issue", 3],
    ]);
  });

  it("drops a failed source without hiding the other one", () => {
    expect(
      mentionItems({ pullRequest: failedReading<PullRequest>(), issues: okReading(issues) }),
    ).toEqual([item(3, "Bug")]);
    expect(
      mentionItems({
        pullRequest: okReading(pullRequest()),
        issues: failedReading<IssueListing>(),
      }),
    ).toEqual([pullRequestItem(pullRequest())]);
  });

  it("is empty when both sources failed", () => {
    expect(
      mentionItems({
        pullRequest: failedReading<PullRequest>(),
        issues: failedReading<IssueListing>(),
      }),
    ).toEqual([]);
  });
});

describe("createMentionCache", () => {
  function sourcesWith(issues: Reading<IssueListing>): MentionSources {
    return { pullRequest: failedReading<PullRequest>(), issues };
  }

  it("reuses a successful reading while it is fresh", async () => {
    let calls = 0;
    let now = 0;
    const cached = createMentionCache(
      async () => {
        calls += 1;
        return sourcesWith(okReading({ issues: [], truncated: false }));
      },
      () => now,
      60000,
    );
    await cached("demo");
    now = 59999;
    await cached("demo");
    expect(calls).toBe(1);
  });

  it("reads again once the reading is older than the maximum age", async () => {
    let calls = 0;
    let now = 0;
    const cached = createMentionCache(
      async () => {
        calls += 1;
        return sourcesWith(okReading({ issues: [], truncated: false }));
      },
      () => now,
      60000,
    );
    await cached("demo");
    now = 60000;
    await cached("demo");
    expect(calls).toBe(2);
  });

  it("never caches a failed issue listing", async () => {
    let calls = 0;
    const cached = createMentionCache(
      async () => {
        calls += 1;
        return sourcesWith(failedReading<IssueListing>());
      },
      () => 0,
      60000,
    );
    await cached("demo");
    await cached("demo");
    expect(calls).toBe(2);
  });

  it("keeps each session in its own entry", async () => {
    const seen: string[] = [];
    const cached = createMentionCache(
      async (name) => {
        seen.push(name);
        return sourcesWith(okReading({ issues: [], truncated: false }));
      },
      () => 0,
      60000,
    );
    await cached("alpha");
    await cached("beta");
    await cached("alpha");
    expect(seen).toEqual(["alpha", "beta"]);
  });
});

describe("mentionKeyAction", () => {
  it("closes the menu on Escape even without items", () => {
    expect(mentionKeyAction("Escape", false, 0)).toBe("close");
  });

  it("moves the active row with the arrows", () => {
    expect(mentionKeyAction("ArrowDown", false, 2)).toBe(1);
    expect(mentionKeyAction("ArrowUp", false, 2)).toBe(-1);
  });

  it("chooses on Enter when items exist", () => {
    expect(mentionKeyAction("Enter", false, 2)).toBe("choose");
  });

  it("lets Enter through when there is nothing to choose", () => {
    expect(mentionKeyAction("Enter", false, 0)).toBeNull();
  });

  it("lets Shift+Enter through so a newline can be typed", () => {
    expect(mentionKeyAction("Enter", true, 2)).toBeNull();
  });

  it("ignores other keys", () => {
    expect(mentionKeyAction("a", false, 2)).toBeNull();
  });
});
