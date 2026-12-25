import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  capActionsLocked,
  capKindOf,
  isCapPause,
  isCostPause,
  pausedReasonLabel,
  raisedCostCap,
  spendOf,
} from "./cap";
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
    host: "",
    branch: "",
    account: "",
    task: "",
    title: "",
    brief: "",
    parent: "",
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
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
            toolCalls: 0,
            messages: 0,
            lastTurnMs: 0,
            lastReply: "",
            ...usage,
          },
  };
}

describe("capKindOf", () => {
  it.each([
    ["cost", "cost"],
    ["tokens", "tokens"],
    ["cohort_cost", "cohort"],
    ["cohort_tokens", "cohort"],
  ])("names the %s pause as the %s cap", (reason, kind) => {
    expect(capKindOf(sessionWith({ pausedReason: reason }))).toBe(kind);
  });

  it("gives no kind to a pause without a cap reason", () => {
    expect(capKindOf(sessionWith({ pausedReason: "" }))).toBeNull();
  });

  it("gives no kind to a cost pause when no cost cap is set", () => {
    expect(capKindOf(sessionWith({ pausedReason: "cost", costCap: 0 }))).toBeNull();
  });

  it("gives no kind to an archived session, even when its pause reason is kept", () => {
    expect(capKindOf(sessionWith({ pausedReason: "cost" }, "archived"))).toBeNull();
  });
});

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

  it("ignores an archived session", () => {
    expect(isCapPause(sessionWith({ pausedReason: "cost" }, "archived"))).toBe(false);
  });
});

describe("isCostPause", () => {
  it("is true when the cost cap stopped the session", () => {
    expect(isCostPause(sessionWith({ pausedReason: "cost", costCap: 5 }))).toBe(true);
  });

  it("is false for a token pause, which has no dollar card", () => {
    expect(isCostPause(sessionWith({ pausedReason: "tokens", costCap: 5 }))).toBe(false);
  });

  it("is false for a cohort pause, which has no dollar card", () => {
    expect(isCostPause(sessionWith({ pausedReason: "cohort_cost", costCap: 5 }))).toBe(false);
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

describe("capActionsLocked", () => {
  it("leaves the cap actions open when online and idle", () => {
    expect(capActionsLocked({ raising: false, stopping: false, offline: false })).toBe(false);
  });

  it("locks the cap actions while offline, since neither can reach the daemon", () => {
    expect(capActionsLocked({ raising: false, stopping: false, offline: true })).toBe(true);
  });

  it("locks the cap actions while a raise is in flight", () => {
    expect(capActionsLocked({ raising: true, stopping: false, offline: false })).toBe(true);
  });

  it("locks the cap actions while a stop is in flight", () => {
    expect(capActionsLocked({ raising: false, stopping: true, offline: false })).toBe(true);
  });
});

describe("pausedReasonLabel", () => {
  const t = translator("fr");

  it("names each budget reason the daemon reports", () => {
    expect(pausedReasonLabel("cost", t)).toBe("Plafond de dépense");
    expect(pausedReasonLabel("tokens", t)).toBe("Plafond de jetons");
    expect(pausedReasonLabel("cohort_cost", t)).toBe("Plafond de dépense de la cohorte");
    expect(pausedReasonLabel("cohort_tokens", t)).toBe("Plafond de jetons de la cohorte");
  });

  it("shows a reason it does not know as the daemon reported it", () => {
    expect(pausedReasonLabel("maintenance", t)).toBe("maintenance");
  });

  it("shows an object prototype name as reported, without reaching the prototype", () => {
    for (const reason of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
      expect(pausedReasonLabel(reason, t)).toBe(reason);
    }
  });
});
