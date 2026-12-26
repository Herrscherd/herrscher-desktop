import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { parseQuietSettings, QuietSource, remindOptions } from "./quietHours.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const reply = {
  quiet_from: "23:30",
  quiet_to: "07:00",
  quiet_active: true,
  approval_remind: "2m0s",
  approval_remind_min: "10s",
  approval_remind_max: "10m0s",
};

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

let stored: typeof reply;
let refuseWrites: boolean;

function writes(): string[][] {
  return daemon.runCommand.mock.calls
    .map(([argv]) => argv as string[])
    .filter((argv) => !argv.includes("--json"));
}

beforeEach(() => {
  stored = reply;
  refuseWrites = false;
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => {
    if (argv.includes("--json")) {
      return done(JSON.stringify(stored));
    }
    return refuseWrites
      ? { ok: true, reply: { kind: "refused", reason: "non", notice: null } }
      : done("");
  });
});

describe("parseQuietSettings", () => {
  it("reads the window, whether it runs now, and the reminder with its bounds", () => {
    expect(parseQuietSettings(JSON.stringify(reply))).toEqual({
      window: { from: "23:30", to: "07:00" },
      active: true,
      remind: "2m0s",
      remindMin: "10s",
      remindMax: "10m0s",
    });
  });

  it("reads empty bounds as no window", () => {
    const off = { ...reply, quiet_from: "", quiet_to: "", quiet_active: false };
    expect(parseQuietSettings(JSON.stringify(off))?.window).toBeNull();
  });

  it("refuses an answer that misses a field", () => {
    const { quiet_active: _, ...partial } = reply;
    expect(parseQuietSettings(JSON.stringify(partial))).toBeNull();
  });
});

describe("remindOptions", () => {
  const settings = { window: null, active: false, remindMin: "10s", remindMax: "10m0s" };

  it("offers never first, the presets within the bounds and the value in place", () => {
    expect(remindOptions({ ...settings, remind: "3m0s" })).toEqual([
      "0s",
      "1m0s",
      "2m0s",
      "3m0s",
      "5m0s",
      "10m0s",
    ]);
  });

  it("offers never once when the reminder is already off", () => {
    expect(remindOptions({ ...settings, remind: "0s" }).filter((one) => one === "0s")).toHaveLength(
      1,
    );
  });
});

describe("QuietSource", () => {
  it("turns the window off, then back on with the hours it had", async () => {
    const quiet = new QuietSource();
    await quiet.refresh("fr");
    stored = { ...reply, quiet_from: "", quiet_to: "", quiet_active: false };
    await quiet.enable(false, "fr");
    expect(quiet.settings?.window).toBeNull();
    await quiet.enable(true, "fr");
    expect(writes()).toEqual([
      ["approve", "quiet", "--from=off"],
      ["approve", "quiet", "--from=23:30", "--to=07:00"],
    ]);
  });

  it("writes only the reminder when the reminder changes", async () => {
    const quiet = new QuietSource();
    await quiet.change({ kind: "remind", remind: "5m0s" }, "fr");
    expect(writes()).toEqual([["approve", "quiet", "--remind=5m0s"]]);
  });

  it("names the setting the daemon refused and keeps what the daemon still holds", async () => {
    refuseWrites = true;
    const quiet = new QuietSource();
    await quiet.enable(false, "fr");
    expect(quiet.refusal?.kind).toBe("window");
    expect(quiet.settings?.window).toEqual({ from: "23:30", to: "07:00" });
    expect(quiet.busy).toBe(false);
    await quiet.change({ kind: "remind", remind: "5m0s" }, "fr");
    expect(quiet.refusal?.kind).toBe("remind");
  });
});
