import { describe, expect, it } from "vitest";
import {
  approvalAnswerArgv,
  approvalWaitMs,
  expiryOf,
  remainingMs,
  withApprovalDeadline,
  withApprovalRisk,
  withoutApproval,
} from "./approval";
import type { Approval } from "./overview";

const approval: Approval = {
  id: "ap1",
  session: "fix-auth",
  tool: "Bash",
  subject: "go test ./...",
  ageMs: 60_000,
};

describe("withApprovalDeadline", () => {
  it("stores the deadline the event carries, read as an instant", () => {
    const details = withApprovalDeadline({}, "ap1", "2026-12-07T10:05:00Z");
    expect(details.ap1).toEqual({ deadline: Date.parse("2026-12-07T10:05:00Z"), risk: null });
  });

  it("keeps a risk already received for the same approval", () => {
    const withRisk = withApprovalRisk({}, "ap1", "high");
    const details = withApprovalDeadline(withRisk, "ap1", "2026-12-07T10:05:00Z");
    expect(details.ap1?.risk).toBe("high");
  });

  it("ignores a missing id, a missing deadline or an unreadable one", () => {
    const details = { ap1: { deadline: 1, risk: null } };
    expect(withApprovalDeadline(details, null, "2026-12-07T10:05:00Z")).toBe(details);
    expect(withApprovalDeadline(details, "ap1", null)).toBe(details);
    expect(withApprovalDeadline(details, "ap1", "bientot")).toBe(details);
  });
});

describe("withApprovalRisk", () => {
  it("stores the risk and keeps a deadline already received", () => {
    const withDeadline = withApprovalDeadline({}, "ap1", "2026-12-07T10:05:00Z");
    const details = withApprovalRisk(withDeadline, "ap1", "medium");
    expect(details.ap1).toEqual({ deadline: Date.parse("2026-12-07T10:05:00Z"), risk: "medium" });
  });

  it("ignores a frame without a risk", () => {
    const details = {};
    expect(withApprovalRisk(details, "ap1", null)).toBe(details);
  });
});

describe("withoutApproval", () => {
  it("forgets an approval once it is answered", () => {
    const details = withApprovalRisk({}, "ap1", "low");
    expect(withoutApproval(details, "ap1")).toEqual({});
  });

  it("returns the same details when the approval is unknown", () => {
    const details = withApprovalRisk({}, "ap1", "low");
    expect(withoutApproval(details, "ap2")).toBe(details);
  });
});

describe("expiryOf", () => {
  it("uses the deadline the event carried", () => {
    const deadline = Date.parse("2026-12-07T10:05:00Z");
    expect(expiryOf(approval, 1_000, { deadline, risk: null })).toBe(deadline);
  });

  it("falls back to the wait left by the daemon's own age when no event was seen", () => {
    expect(expiryOf(approval, 1_000_000, undefined)).toBe(1_000_000 + approvalWaitMs - 60_000);
  });

  it("does not place the expiry before the read when the age already exceeds the wait", () => {
    const aged = { ...approval, ageMs: approvalWaitMs + 30_000 };
    expect(expiryOf(aged, 1_000_000, undefined)).toBe(1_000_000);
  });
});

describe("remainingMs", () => {
  it("counts down to the expiry", () => {
    expect(remainingMs(10_000, 4_000)).toBe(6_000);
  });

  it("never goes below zero once the expiry has passed", () => {
    expect(remainingMs(10_000, 12_000)).toBe(0);
  });
});

describe("approvalAnswerArgv", () => {
  it("allows the request once with no flag", () => {
    expect(approvalAnswerArgv("ap1", "once", "")).toEqual(["approve", "allow", "ap1"]);
  });

  it("allows the request for the session", () => {
    expect(approvalAnswerArgv("ap1", "session", "")).toEqual([
      "approve",
      "allow",
      "ap1",
      "--session",
    ]);
  });

  it("allows the request always", () => {
    expect(approvalAnswerArgv("ap1", "always", "")).toEqual([
      "approve",
      "allow",
      "ap1",
      "--always",
    ]);
  });

  it("denies the request without a reason when none is given", () => {
    expect(approvalAnswerArgv("ap1", "deny", "   ")).toEqual(["approve", "deny", "ap1"]);
  });

  it("denies the request with the trimmed reason", () => {
    expect(approvalAnswerArgv("ap1", "deny", "  trop large  ")).toEqual([
      "approve",
      "deny",
      "ap1",
      "--reason=trop large",
    ]);
  });

  it("caps the reason at 200 characters, as the terminal does", () => {
    const [, , , flag] = approvalAnswerArgv("ap1", "deny", "a".repeat(250));
    expect(flag).toBe(`--reason=${"a".repeat(200)}`);
  });
});
