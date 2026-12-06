import { describe, expect, it } from "vitest";
import type { Session, SessionUsage } from "../model/sessions";
import { sessionLook, statusLook } from "./status";

function sessionWith(status: Session["status"], pausedReason: string): Session {
  const usage: SessionUsage = {
    cost: 5,
    tokensIn: 0,
    tokensOut: 0,
    turns: 3,
    costCap: 5,
    tokenCap: 0,
    startedAt: null,
    pausedReason,
  };
  return {
    name: "fix-auth",
    agent: "claude",
    project: "herrscher",
    status,
    worktree: "",
    gateways: [],
    task: "",
    parent: "",
    usage,
  };
}

describe("sessionLook", () => {
  it("names a cap pause as a reached cap, not a plain pause", () => {
    expect(sessionLook(sessionWith("paused", "cost")).label).toBe("status.capReached");
  });

  it("keeps the plain pause for a pause without a cap reason", () => {
    expect(sessionLook(sessionWith("paused", "")).label).toBe(statusLook.paused.label);
  });

  it("ignores a stale cap reason on a running session", () => {
    expect(sessionLook(sessionWith("running", "cost")).label).toBe(statusLook.running.label);
  });
});
