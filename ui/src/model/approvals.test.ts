import { describe, expect, it } from "vitest";
import {
  type ApprovalRule,
  parseApprovalRule,
  parseApprovalRules,
  parseSpendCost,
  ruleDecisionLook,
  ruleTarget,
} from "./approvals";

describe("parseApprovalRule", () => {
  it("reads the decision, the tool and the glob between parentheses", () => {
    expect(parseApprovalRule("allow Bash(go test ./...)")).toEqual({
      decision: "allow",
      tool: "Bash",
      pattern: "go test ./...",
    });
  });

  it("reads a rule that names a tool without a pattern", () => {
    expect(parseApprovalRule("ask Bash")).toEqual({ decision: "ask", tool: "Bash", pattern: "" });
  });

  it("refuses an unknown decision word", () => {
    expect(parseApprovalRule("permit Bash(ls)")).toBeNull();
  });

  it("refuses a rule that names no tool", () => {
    expect(parseApprovalRule("deny (rm)")).toBeNull();
    expect(parseApprovalRule("deny ")).toBeNull();
  });

  it("refuses an unclosed pattern", () => {
    expect(parseApprovalRule("deny Bash(rm -rf")).toBeNull();
  });

  it("refuses a bare word with no tool", () => {
    expect(parseApprovalRule("allow")).toBeNull();
  });
});

describe("parseApprovalRules", () => {
  it("reads every rule the daemon lists", () => {
    const json = JSON.stringify([
      "allow Bash(go test ./...)",
      "deny Bash(git push --force origin master)",
    ]);
    expect(parseApprovalRules(json)).toEqual([
      { decision: "allow", tool: "Bash", pattern: "go test ./..." },
      { decision: "deny", tool: "Bash", pattern: "git push --force origin master" },
    ]);
  });

  it("accepts an empty list", () => {
    expect(parseApprovalRules("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list of rule texts", () => {
    expect(parseApprovalRules("{}")).toBeNull();
    expect(parseApprovalRules("garbage")).toBeNull();
    expect(parseApprovalRules(JSON.stringify([42]))).toBeNull();
  });

  it("rejects the whole reply when one rule cannot be read", () => {
    expect(parseApprovalRules(JSON.stringify(["allow Bash(ls)", "permit Bash"]))).toBeNull();
  });
});

describe("ruleTarget", () => {
  it("shows the pattern inside the tool name", () => {
    const rule: ApprovalRule = { decision: "allow", tool: "Bash", pattern: "go test ./..." };
    expect(ruleTarget(rule)).toBe("Bash(go test ./...)");
  });

  it("shows the bare tool name when there is no pattern", () => {
    expect(ruleTarget({ decision: "ask", tool: "Bash", pattern: "" })).toBe("Bash");
  });
});

describe("ruleDecisionLook", () => {
  it("gives each decision its own message and tone", () => {
    expect(ruleDecisionLook({ decision: "allow", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.allow",
      tone: "ok",
    });
    expect(ruleDecisionLook({ decision: "ask", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.ask",
      tone: "warn",
    });
    expect(ruleDecisionLook({ decision: "deny", tool: "Bash", pattern: "" })).toEqual({
      key: "approvals.action.deny",
      tone: "err",
    });
  });
});

describe("parseSpendCost", () => {
  it("reads the cost of the spend of the period", () => {
    expect(parseSpendCost(JSON.stringify({ range: "24h", spend: { cost: 6.42 } }))).toBe(6.42);
  });

  it("accepts a period that cost nothing", () => {
    expect(parseSpendCost(JSON.stringify({ spend: { cost: 0 } }))).toBe(0);
  });

  it("rejects a reply without a spend cost", () => {
    expect(parseSpendCost("{}")).toBeNull();
    expect(parseSpendCost(JSON.stringify({ spend: {} }))).toBeNull();
    expect(parseSpendCost(JSON.stringify({ spend: { cost: "6.42" } }))).toBeNull();
    expect(parseSpendCost("garbage")).toBeNull();
  });

  it("rejects a negative cost", () => {
    expect(parseSpendCost(JSON.stringify({ spend: { cost: -1 } }))).toBeNull();
  });
});
