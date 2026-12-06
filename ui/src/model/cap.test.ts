import { describe, expect, it } from "vitest";
import { isCapPause, isCostPause, raisedCostCap, spendOf, stoppedWithTurn } from "./cap";
import type { Session, SessionUsage } from "./sessions";

function sessionWith(
  usage: Partial<SessionUsage> | null,
  status: Session["status"] = "paused",
): Session {
  return {
    name: "fix-auth",
    agent: "claude",
    project: "herrscher",
    status,
    worktree: "",
    gateways: [],
    task: "",
    parent: "",
    usage:
      usage === null
        ? null
        : {
            cost: 5,
            tokensIn: 0,
            tokensOut: 0,
            turns: 3,
            costCap: 5,
            tokenCap: 0,
            startedAt: null,
            pausedReason: "",
            ...usage,
          },
  };
}

describe("isCapPause", () => {
  it.each(["cost", "tokens", "cohort_cost", "cohort_tokens"])("recognises the %s cap", (reason) => {
    expect(isCapPause(sessionWith({ pausedReason: reason }))).toBe(true);
  });

  it("ignores a session without a pause reason", () => {
    expect(isCapPause(sessionWith({ pausedReason: "" }))).toBe(false);
  });

  it("ignores a session without usage", () => {
    expect(isCapPause(sessionWith(null))).toBe(false);
  });
});

describe("isCostPause", () => {
  it("is true when the cost cap stopped the session", () => {
    expect(isCostPause(sessionWith({ pausedReason: "cost", costCap: 5 }))).toBe(true);
  });

  it("is false for a token pause, which has no dollar card", () => {
    expect(isCostPause(sessionWith({ pausedReason: "tokens", costCap: 5 }))).toBe(false);
  });

  it("is false when no cost cap is set", () => {
    expect(isCostPause(sessionWith({ pausedReason: "cost", costCap: 0 }))).toBe(false);
  });
});

describe("raisedCostCap", () => {
  it("doubles the current cap", () => {
    expect(raisedCostCap(5)).toBe(10);
  });
});

describe("spendOf", () => {
  it("gives the spend against a cost cap", () => {
    expect(spendOf(sessionWith({ cost: 5, costCap: 5 }))).toEqual({ cost: 5, cap: 5 });
  });

  it("gives nothing when no cost cap is set", () => {
    expect(spendOf(sessionWith({ cost: 2, costCap: 0 }))).toBeNull();
  });

  it("gives nothing without usage", () => {
    expect(spendOf(sessionWith(null))).toBeNull();
  });
});

describe("stoppedWithTurn", () => {
  it("counts the sub-agents the pause stopped", () => {
    const subagents = [
      sessionWith({ pausedReason: "" }, "paused"),
      sessionWith({ pausedReason: "" }, "running"),
      sessionWith({ pausedReason: "" }, "paused"),
    ];
    expect(stoppedWithTurn(subagents)).toBe(2);
  });
});
