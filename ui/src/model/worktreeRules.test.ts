import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import { forbiddenWith, parseWorktreeRules, worktreeRulesCall } from "./worktreeRules";

function rulesReply(rules: Record<string, unknown>): string {
  return JSON.stringify({
    project: "herrscher",
    rules: Object.entries(rules).map(([rule, value]) => ({ rule, value, default: true })),
  });
}

const served = {
  base: "origin",
  template: "{type}/{issue}-{title}",
  "after-merge": "delete",
  push: "turn-end",
  forbidden: ["master"],
};

describe("parseWorktreeRules", () => {
  it("reads the five rules the daemon serves", () => {
    expect(parseWorktreeRules(rulesReply(served))).toEqual({
      project: "herrscher",
      base: "origin",
      template: "{type}/{issue}-{title}",
      afterMerge: "delete",
      push: "turn-end",
      forbidden: ["master"],
    });
  });

  it.each(Object.keys(served))("refuses a reply without the %s rule", (missing) => {
    expect(parseWorktreeRules(rulesReply({ ...served, [missing]: undefined }))).toBeNull();
  });

  it("accepts an empty forbidden list", () => {
    expect(parseWorktreeRules(rulesReply({ ...served, forbidden: [] }))?.forbidden).toEqual([]);
  });
});

describe("worktreeRulesCall", () => {
  it("sends only the rule that changes", () => {
    expect(argvOfCall(worktreeRulesCall("herrscher", { afterMerge: "keep" }))).toEqual([
      "worktree",
      "set-rules",
      "--project=herrscher",
      "--after-merge=keep",
    ]);
  });

  it("sends the forbidden patterns as one list", () => {
    expect(
      argvOfCall(worktreeRulesCall("herrscher", { forbidden: ["master", "release/*"] })),
    ).toContain("--forbidden=master,release/*");
  });
});

describe("forbiddenWith", () => {
  it("adds each new pattern once, after the ones already there", () => {
    expect(forbiddenWith(["master"], " release/*, master , release/*,hotfix ")).toEqual([
      "master",
      "release/*",
      "hotfix",
    ]);
  });

  it("refuses a text that adds nothing", () => {
    expect(forbiddenWith(["master"], " , master")).toBeNull();
  });
});
