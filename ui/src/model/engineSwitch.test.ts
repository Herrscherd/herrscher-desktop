import { describe, expect, it } from "vitest";
import type { DaemonParam, DaemonVerb } from "./commands";
import { announcesSwitchAndResume, spareEngineOf } from "./engineSwitch";
import type { AccountLimits } from "./providers";

const param = (name: string, required = false): DaemonParam => ({
  name,
  help: "",
  required,
  valueRequired: true,
  operand: false,
});

const switchVerb = (...params: DaemonParam[]): DaemonVerb => ({
  path: ["session", "switch"],
  help: "",
  params: [param("name", true), param("vendor", true), ...params],
  tool: false,
});

describe("announcesSwitchAndResume", () => {
  it("trusts a switch that resumes and needs no launch command", () => {
    expect(announcesSwitchAndResume([switchVerb(param("cmd"), param("resume"))])).toBe(true);
  });

  it.each([
    ["has no switch", []],
    ["cannot resume with it", [switchVerb(param("cmd"))]],
    ["asks for a launch command", [switchVerb(param("cmd", true), param("resume"))]],
  ])("announces nothing when the daemon %s", (_, verbs) => {
    expect(announcesSwitchAndResume(verbs)).toBe(false);
  });
});

describe("spareEngineOf", () => {
  const codex: AccountLimits = {
    vendor: "codex",
    account: "default",
    plan: "",
    status: "ready",
    connection: "connected",
    limits: [{ window: "five-hour", scope: "", usedPercent: 40, resetsAt: "" }],
    projectCount: 0,
  };

  it("proposes a connected engine other than the current one", () => {
    expect(spareEngineOf([{ ...codex, vendor: "claude" }, codex], "claude")).toBe("codex");
  });

  it.each<[string, Partial<AccountLimits>]>([
    ["is the current one", { vendor: "claude" }],
    ["is not ready", { status: "unavailable" }],
    ["is disconnected", { connection: "disconnected" }],
    ["cannot be checked", { connection: "unknown" }],
    [
      "has one of its limits spent",
      {
        limits: [...codex.limits, { window: "weekly", scope: "", usedPercent: 100, resetsAt: "" }],
      },
    ],
  ])("proposes nothing when the only account %s", (_, change) => {
    expect(spareEngineOf([{ ...codex, ...change }], "claude")).toBeNull();
  });
});
