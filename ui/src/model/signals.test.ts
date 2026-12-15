import { describe, expect, it } from "vitest";
import type { CommandOutcome, Failure } from "../daemon";
import { readSignal, signalNames } from "./signals";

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
