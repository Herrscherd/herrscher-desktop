import { describe, expect, it } from "vitest";
import { ActiveDot, Circle, LoaderCircle } from "../lib/ui";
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
    expect(sessionLook(sessionWith("paused", "cost"), false).label).toBe("status.capReached");
  });

  it("names a token cap pause as a reached token cap", () => {
    expect(sessionLook(sessionWith("paused", "tokens", 0), false).label).toBe(
      "status.capReachedTokens",
    );
  });

  it.each(["cohort_cost", "cohort_tokens"])(
    "names a %s pause as a reached cohort cap",
    (reason) => {
      expect(sessionLook(sessionWith("paused", reason, 0), false).label).toBe(
        "status.capReachedCohort",
      );
    },
  );

  it("keeps the plain pause for a pause without a cap reason", () => {
    expect(sessionLook(sessionWith("paused", ""), false).label).toBe(statusLook.paused.label);
  });

  it("names a selected session with a turn running as running, with a spinner", () => {
    const look = sessionLook(sessionWith("running", ""), true);
    expect(look.label).toBe("status.running");
    expect(look.glyph).toBe(LoaderCircle);
    expect(look.spin).toBe(true);
  });

  it("names a selected session with no turn as at rest, with the rest circle and no spinner", () => {
    const look = sessionLook(sessionWith("running", ""), false);
    expect(look.label).toBe("status.idle");
    expect(look.glyph).toBe(Circle);
    expect(look.spin).toBeUndefined();
  });

  it("ignores a stale cap reason on a running session", () => {
    expect(sessionLook(sessionWith("running", "cost"), false).label).toBe("status.idle");
  });

  it("reads an archived session as archived, even when its cap reason is kept", () => {
    expect(sessionLook(sessionWith("archived", "cost"), false).label).toBe(
      statusLook.archived.label,
    );
  });
});

describe("statusLook for a session that is not selected or is a sub-agent", () => {
  it("names a running session as active, not as at rest, with a neutral dot and no spinner", () => {
    expect(statusLook.running.label).toBe("status.active");
    expect(statusLook.running.glyph).toBe(ActiveDot);
    expect(statusLook.running.spin).toBeUndefined();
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
