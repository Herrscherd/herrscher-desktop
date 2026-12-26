import { describe, expect, it } from "vitest";
import {
  type ForgeIssue,
  issueNamedIn,
  issueSession,
  parseForgeIssues,
  parseForgePulls,
} from "./forge";
import type { Session } from "./sessions";

const issue: ForgeIssue = { number: 277, title: "Legacy", branch: "fix/277", tasks: null };

function session(name: string, fields: Partial<Session>): Session {
  return {
    name,
    project: "herrscher",
    status: "running",
    pullRequest: null,
    issue: null,
    ...fields,
  } as Session;
}

const onIssue = { issue: { number: 277, checked: null, total: null } };

describe("parseForgeIssues", () => {
  it("reads the title, and the branch and tasks when the daemon gives them", () => {
    const json = JSON.stringify({
      issues: [
        { number: 277, title: "Legacy", branch: "fix/277", tasks: { done: 2, total: 9 } },
        { number: 209, title: "Budget" },
      ],
      truncated: false,
    });
    expect(parseForgeIssues(json)).toEqual([
      { number: 277, title: "Legacy", branch: "fix/277", tasks: { done: 2, total: 9 } },
      { number: 209, title: "Budget", branch: "", tasks: null },
    ]);
  });

  it("rejects a payload without issues and a row without a number", () => {
    expect(parseForgeIssues("{}")).toBeNull();
    expect(parseForgeIssues('{"issues":[{"title":"x"}]}')).toBeNull();
  });
});

describe("parseForgePulls", () => {
  it("reads the head branch and rejects a row without one", () => {
    const pull = { number: 279, title: "Sweep", head: "fix/sweep", author: "ana" };
    expect(parseForgePulls(JSON.stringify({ pullRequests: [pull] }))).toEqual([pull]);
    expect(parseForgePulls(JSON.stringify({ pullRequests: [{ ...pull, head: "" }] }))).toBeNull();
  });
});

describe("issueSession", () => {
  it("finds the session at work on the issue", () => {
    const working = session("work", onIssue);
    expect(issueSession(issue, "herrscher", [session("other", {}), working])).toBe(working);
  });

  it("leaves out the session of another project whose issue has the same number", () => {
    const elsewhere = session("elsewhere", { ...onIssue, project: "vogt" });
    const here = session("here", onIssue);
    expect(issueSession(issue, "herrscher", [elsewhere])).toBeNull();
    expect(issueSession(issue, "herrscher", [elsewhere, here])).toBe(here);
  });

  it("ignores an archived session and one that already opened its pull request", () => {
    const pullRequest = { number: 1, state: "open", draft: false, checks: "none" } as const;
    expect(
      issueSession(issue, "herrscher", [
        session("old", { ...onIssue, status: "archived" }),
        session("done", { ...onIssue, pullRequest }),
      ]),
    ).toBeNull();
  });
});

describe("issueNamedIn", () => {
  it("finds the issue the prompt names when it proposes a branch", () => {
    expect(issueNamedIn("Voir #12 puis #277.", [issue])).toBe(issue);
  });

  it("does not take a longer number for the issue, nor an issue without a branch", () => {
    expect(issueNamedIn("Voir #2771", [issue])).toBeNull();
    expect(issueNamedIn("Voir #277", [{ ...issue, branch: "" }])).toBeNull();
  });
});
