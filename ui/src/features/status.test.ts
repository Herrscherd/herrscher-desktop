import { describe, expect, it } from "vitest";
import { ActiveDot, Circle, CircleAlert, CircleQuestionMark, LoaderCircle } from "../lib/ui";
import type { Session, SessionUsage } from "../model/sessions";
import { statusTone } from "../model/sessions";
import {
  capComposerLabel,
  chipToneOf,
  type SessionSignals,
  sessionLook,
  statusLook,
} from "./status";

const quiet: SessionSignals = { turnRunning: false, awaiting: false, overview: null };
const turning: SessionSignals = { turnRunning: true, awaiting: false, overview: null };
const awaiting: SessionSignals = { turnRunning: false, awaiting: true, overview: "review" };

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
    toolCalls: 0,
    messages: 0,
    lastTurnMs: 0,
    lastReply: "",
  };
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
    usage,
  };
}

describe("sessionLook", () => {
  it("names a cost cap pause as a reached cap, not a plain pause", () => {
    expect(sessionLook(sessionWith("paused", "cost"), quiet).label).toBe("status.capReached");
  });

  it("names a token cap pause as a reached token cap", () => {
    expect(sessionLook(sessionWith("paused", "tokens", 0), quiet).label).toBe(
      "status.capReachedTokens",
    );
  });

  it.each(["cohort_cost", "cohort_tokens"])(
    "names a %s pause as a reached cohort cap",
    (reason) => {
      expect(sessionLook(sessionWith("paused", reason, 0), quiet).label).toBe(
        "status.capReachedCohort",
      );
    },
  );

  it("keeps the plain pause for a pause without a cap reason", () => {
    expect(sessionLook(sessionWith("paused", ""), quiet).label).toBe(statusLook.paused.label);
  });

  it("names a selected session with a turn running as running, with a spinner", () => {
    const look = sessionLook(sessionWith("running", ""), turning);
    expect(look.label).toBe("status.running");
    expect(look.glyph).toBe(LoaderCircle);
    expect(look.spin).toBe(true);
  });

  it("names a selected session with no turn as at rest, with the rest circle and no spinner", () => {
    const look = sessionLook(sessionWith("running", ""), quiet);
    expect(look.label).toBe("status.idle");
    expect(look.glyph).toBe(Circle);
    expect(look.spin).toBeUndefined();
  });

  it("names a running session waiting for an approval as awaiting, whatever the turn says", () => {
    const look = sessionLook(sessionWith("running", ""), { ...awaiting, turnRunning: true });
    expect(look.label).toBe("badge.awaiting");
    expect(look.glyph).toBe(CircleAlert);
    expect(look.spin).toBeUndefined();
  });

  it("names a running session the daemon reports as working as running, even without a local turn", () => {
    expect(sessionLook(sessionWith("running", ""), { ...quiet, overview: "working" }).label).toBe(
      "status.running",
    );
  });

  it("names a running session whose reading is incomplete as unknown, not as at rest", () => {
    const look = sessionLook(sessionWith("running", ""), { ...quiet, overview: "unknown" });
    expect(look.label).toBe("status.unknown");
    expect(look.glyph).toBe(CircleQuestionMark);
  });

  it("ignores a stale cap reason on a running session", () => {
    expect(sessionLook(sessionWith("running", "cost"), quiet).label).toBe("status.idle");
  });

  it("reads an archived session as archived, even when its cap reason is kept", () => {
    expect(sessionLook(sessionWith("archived", "cost"), quiet).label).toBe(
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

describe("header chip tone follows the sidebar tone of each status", () => {
  it.each([
    ["paused", "warn"],
    ["archived", "neutral"],
  ] as const)("paints a %s session the tone the sidebar uses for it", (status, chip) => {
    const look = sessionLook(sessionWith(status, ""), quiet);
    expect(look.tone).toBe(chip);
    expect(look.tone).toBe(chipToneOf(statusTone(status)));
  });

  it("paints a running session with a turn the tone the sidebar uses for running", () => {
    const look = sessionLook(sessionWith("running", ""), turning);
    expect(look.tone).toBe("info");
    expect(look.tone).toBe(chipToneOf(statusTone("running")));
  });

  it("paints a cap pause with the paused tone of the sidebar", () => {
    expect(sessionLook(sessionWith("paused", "cost"), quiet).tone).toBe(
      chipToneOf(statusTone("paused")),
    );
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
