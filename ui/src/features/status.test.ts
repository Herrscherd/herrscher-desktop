import { describe, expect, it } from "vitest";
import type { Session, SessionUsage } from "../model/sessions";
import { capComposerLabel, sessionLook, statusLook } from "./status";

function sessionWith(status: Session["status"], pausedReason: string, costCap = 5): Session {
  const usage: SessionUsage = {
    cost: 5,
    tokensIn: 0,
    tokensOut: 0,
    turns: 3,
    costCap,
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
  it("names a cost cap pause as a reached cap, not a plain pause", () => {
    expect(sessionLook(sessionWith("paused", "cost")).label).toBe("status.capReached");
  });

  it("names a token cap pause as a reached token cap", () => {
    expect(sessionLook(sessionWith("paused", "tokens", 0)).label).toBe("status.capReachedTokens");
  });

  it.each(["cohort_cost", "cohort_tokens"])(
    "names a %s pause as a reached cohort cap",
    (reason) => {
      expect(sessionLook(sessionWith("paused", reason, 0)).label).toBe("status.capReachedCohort");
    },
  );

  it("keeps the plain pause for a pause without a cap reason", () => {
    expect(sessionLook(sessionWith("paused", "")).label).toBe(statusLook.paused.label);
  });

  it("reads a running session with no turn as at rest, not as running", () => {
    expect(sessionLook(sessionWith("running", "")).label).toBe("status.idle");
  });

  it("ignores a stale cap reason on a running session", () => {
    expect(sessionLook(sessionWith("running", "cost")).label).toBe("status.idle");
  });

  it("reads an archived session as archived, even when its cap reason is kept", () => {
    expect(sessionLook(sessionWith("archived", "cost")).label).toBe(statusLook.archived.label);
  });
});

describe("capComposerLabel", () => {
  it("asks for a reply to resume only after a cost cap", () => {
    expect(capComposerLabel.cost).toBe("composer.capPaused");
  });

  it("says a token cap must be raised, and does not ask for a reply", () => {
    expect(capComposerLabel.tokens).toBe("composer.capPausedTokens");
  });

  it("says a cohort cap must be raised, and does not ask for a reply", () => {
    expect(capComposerLabel.cohort).toBe("composer.capPausedCohort");
  });
});
