import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { argvOf } from "../verbs/argv";
import type { VerbCall } from "../verbs/call";
import { argvOfCall } from "../verbs/call";
import {
  approvalAnswerCall,
  approvalFrom,
  approvalRemainingMs,
  grantedCall,
  grantedTodayOf,
  isPlainEnter,
  parseGrantedToday,
  withApprovalDeadline,
  withApprovalRisk,
  withoutApproval,
  withoutVanished,
} from "./approval";
import type { Approval } from "./overview";
import type { Session } from "./sessions";

const approval: Approval = {
  id: "ap1",
  session: "fix-auth",
  tool: "Bash",
  subject: "go test ./...",

  ageMs: 60_000,
};

describe("approvalFrom", () => {
  const sessions = ["lead", "schema:lead", "relecture:schema", "voisine"].map((spec): Session => {
    const [name = "", parent = ""] = spec.split(":");
    return {
      name,
      parent,
      agent: "claude",
      project: "",
      status: "running",
      worktree: "",
      host: "",
      branch: "",
      account: "",
      gateways: [],
      task: "",
      title: "",
      brief: "",
      usage: null,
      previousAgents: [],
      toolAccess: null,
      pullRequest: null,
      issue: null,
    };
  });
  const waiting = (session: string, id = session): Approval => ({ ...approval, id, session });

  it("brings the request of a nested sub-agent up to its whole lineage", () => {
    const approvals = [waiting("relecture")];
    expect(approvalFrom(approvals, sessions, "lead")?.id).toBe("relecture");
    expect(approvalFrom(approvals, sessions, "schema")?.id).toBe("relecture");
  });

  it("puts the request of the session itself before those of its sub-agents", () => {
    const approvals = [waiting("schema"), waiting("lead")];
    expect(approvalFrom(approvals, sessions, "lead")?.id).toBe("lead");
  });

  it("does not bring a request down to the sub-agents nor across to another session", () => {
    const approvals = [waiting("lead")];
    expect(approvalFrom(approvals, sessions, "schema")).toBeNull();
    expect(approvalFrom(approvals, sessions, "voisine")).toBeNull();
  });
});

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

describe("approvalRemainingMs", () => {
  it("counts a daemon deadline down with the daemon clock", () => {
    const detail = { deadline: 50_000, risk: null };
    expect(approvalRemainingMs(approval, 1_000, detail, 999_999, 40_000)).toBe(10_000);
  });

  it("falls back to the age estimate while the daemon clock is unknown", () => {
    const detail = { deadline: 50_000, risk: null };
    expect(approvalRemainingMs(approval, 1_000, detail, 4_000, null)).toBe(237_000);
  });

  it("estimates from the reported age when no deadline is known", () => {
    expect(approvalRemainingMs(approval, 1_000, undefined, 4_000, 40_000)).toBe(237_000);
  });

  it("never goes below zero once the deadline has passed", () => {
    const detail = { deadline: 50_000, risk: null };
    expect(approvalRemainingMs(approval, 1_000, detail, 4_000, 60_000)).toBe(0);
  });
});

function reasonOf(call: VerbCall): unknown {
  return (call.input as { reason?: unknown }).reason;
}

describe("approvalAnswerCall", () => {
  it("cuts a reason longer than 200 runes down to 200 runes", () => {
    expect(reasonOf(approvalAnswerCall("ap1", "deny", "a".repeat(250)))).toBe("a".repeat(200));
  });

  it("cuts by code points, so an emoji on the boundary is kept whole", () => {
    expect(reasonOf(approvalAnswerCall("ap1", "deny", `${"a".repeat(199)}😀b`))).toBe(
      `${"a".repeat(199)}😀`,
    );
  });

  it("collapses each run of whitespace into one space, as the terminal does", () => {
    expect(reasonOf(approvalAnswerCall("ap1", "deny", "trop\n\n  large\tbien"))).toBe(
      "trop large bien",
    );
  });
});

describe("withoutVanished", () => {
  const listed = (id: string): Approval => ({ ...approval, id });

  it("forgets an approval that was listed and is listed no more", () => {
    const details = withApprovalRisk({}, "ap1", "low");
    expect(withoutVanished(details, [listed("ap1")], [])).toEqual({});
  });

  it("keeps an approval the list has not shown yet", () => {
    const details = withApprovalRisk({}, "ap1", "low");
    expect(withoutVanished(details, [], [])).toBe(details);
  });

  it("returns the same details while every listed approval is still listed", () => {
    const details = withApprovalRisk({}, "ap1", "low");
    expect(withoutVanished(details, [listed("ap1")], [listed("ap1")])).toBe(details);
  });
});

describe("approve granted", () => {
  it("asks the daemon for the count as JSON", () => {
    const call = grantedCall();
    expect(argvOf(call.verb, call.input)).toEqual(["approve", "granted", "--json"]);
  });

  it("reads the granted count of today", () => {
    expect(parseGrantedToday('{"granted":14}')).toBe(14);
    expect(parseGrantedToday('{"granted":0}')).toBe(0);
  });

  it("refuses a count that is missing, negative or not an integer", () => {
    expect(parseGrantedToday("{}")).toBeNull();
    expect(parseGrantedToday('{"granted":-1}')).toBeNull();
    expect(parseGrantedToday('{"granted":1.5}')).toBeNull();
    expect(parseGrantedToday("not json")).toBeNull();
  });
});

describe("grantedTodayOf", () => {
  it("reads the count from a successful reply", () => {
    expect(
      grantedTodayOf({
        ok: true,
        reply: { kind: "done", text: '{"granted":3}', notice: null, output: null },
      }),
    ).toBe(3);
  });

  it("gives nothing when the read failed", () => {
    expect(
      grantedTodayOf({ ok: false, failure: { code: "daemon_unreachable", detail: "" } }),
    ).toBeNull();
  });
});

describe("argv", () => {
  const approvalAnswerArgv = (...args: Parameters<typeof approvalAnswerCall>) =>
    argvOfCall(approvalAnswerCall(...args));

  it("allows the request once with no flag", () => {
    expect(approvalAnswerArgv("ap1", "once", "")).toEqual(["approve", "allow", "--id=ap1"]);
  });

  it("allows the request for the session", () => {
    expect(approvalAnswerArgv("ap1", "session", "")).toEqual([
      "approve",
      "allow",
      "--id=ap1",
      "--session",
    ]);
  });

  it("allows the request always", () => {
    expect(approvalAnswerArgv("ap1", "always", "")).toEqual([
      "approve",
      "allow",
      "--id=ap1",
      "--always",
    ]);
  });

  it("denies the request without a reason when none is given", () => {
    expect(approvalAnswerArgv("ap1", "deny", "   ")).toEqual(["approve", "deny", "--id=ap1"]);
  });

  it("denies the request with the normalized reason", () => {
    expect(approvalAnswerArgv("ap1", "deny", "  trop\n\n  large ")).toEqual([
      "approve",
      "deny",
      "--id=ap1",
      "--reason=trop large",
    ]);
  });
});

describe("isPlainEnter", () => {
  class FakeElement {
    constructor(private readonly tag: string) {}
    closest(selector: string) {
      return selector.split(", ").includes(this.tag) ? this : null;
    }
  }
  const press = (over: object = {}) =>
    isPlainEnter({
      key: "Enter",
      target: new FakeElement("body"),
      ...over,
    } as unknown as KeyboardEvent);

  beforeEach(() => {
    vi.stubGlobal("Element", FakeElement);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("answers a bare Enter pressed outside any control", () => {
    expect(press()).toBe(true);
  });

  it.each([
    { key: " " },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { shiftKey: true },
    { repeat: true },
    { isComposing: true },
    { defaultPrevented: true },
  ])("ignores %j", (over) => {
    expect(press(over)).toBe(false);
  });

  it.each(["textarea", "input", "button", "a", "dialog", "[contenteditable]"])(
    "leaves an Enter pressed in %s to it",
    (tag) => {
      expect(press({ target: new FakeElement(tag) })).toBe(false);
    },
  );
});
