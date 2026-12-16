import { describe, expect, it } from "vitest";
import type { CommandOutcome, Failure } from "../daemon";
import { translator } from "../i18n";
import { faultDetail, faultReason, readSignal, signalNames } from "./signals";

const translate = translator("fr");

const parseNumber = (text: string) => (text === "7" ? 7 : null);

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

describe("readSignal", () => {
  it("returns the parsed value of a readable reply", () => {
    expect(readSignal(done("7"), parseNumber, "usage")).toEqual({ ok: true, value: 7 });
  });

  it("reports a transport failure with the daemon's failure", () => {
    const failure: Failure = { code: "daemon_unreachable", detail: "socket" };
    expect(readSignal({ ok: false, failure }, parseNumber, "health")).toEqual({
      ok: false,
      fault: { kind: "failed", failure },
    });
  });

  it("reports a refusal with the daemon's reason", () => {
    const outcome: CommandOutcome = {
      ok: true,
      reply: { kind: "refused", reason: "no budget", notice: null },
    };
    expect(readSignal(outcome, parseNumber, "overview")).toEqual({
      ok: false,
      fault: { kind: "refused", reason: "no budget" },
    });
  });

  it("reports an unreadable reply as a failure naming the signal", () => {
    expect(readSignal(done("nope"), parseNumber, "approvals")).toEqual({
      ok: false,
      fault: {
        kind: "failed",
        failure: { code: "reply_unreadable", detail: "approvals" },
      },
    });
  });
});

describe("signalNames", () => {
  it("lists every signal the workspace polls, once", () => {
    expect([...signalNames].sort()).toEqual(
      [
        "approvals",
        "health",
        "hosts",
        "overview",
        "projects",
        "schedules",
        "sessionInfo",
        "usage",
      ].sort(),
    );
    expect(new Set(signalNames).size).toBe(signalNames.length);
  });
});

describe("faultDetail", () => {
  it("gives the detail of a failed command", () => {
    expect(
      faultDetail(
        { kind: "failed", failure: { code: "daemon_unreachable", detail: "socket" } },
        translate,
      ),
    ).toBe("socket");
  });

  it("gives no detail for an unreadable reply, whose detail only names the signal", () => {
    expect(
      faultDetail(
        { kind: "failed", failure: { code: "reply_unreadable", detail: "projects" } },
        translate,
      ),
    ).toBeUndefined();
  });

  it("gives no detail for a refusal, whose reason is already the lead", () => {
    expect(faultDetail({ kind: "refused", reason: "no access" }, translate)).toBeUndefined();
  });

  it("gives the fallback text when the failed command has no detail", () => {
    expect(
      faultDetail(
        { kind: "failed", failure: { code: "daemon_unreachable", detail: "" } },
        translate,
      ),
    ).toBe(translate("daemon.noDetail"));
  });
});

describe("faultReason", () => {
  it("gives the daemon's reason for a refusal that has one", () => {
    expect(faultReason({ kind: "refused", reason: "no access" }, translate)).toBe("no access");
  });

  it("gives the fallback text for a refusal whose reason is empty", () => {
    expect(faultReason({ kind: "refused", reason: "" }, translate)).toBe(
      translate("daemon.noDetail"),
    );
  });
});
