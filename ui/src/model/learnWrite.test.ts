import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { writeLearnSetting } from "./learn";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const refused = (reason: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "refused", reason, notice: null },
});

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("writeLearnSetting", () => {
  it("reports a write the daemon refused as a refusal", async () => {
    daemon.runCommand.mockResolvedValue(refused("écriture refusée"));
    expect(await writeLearnSetting(false, "fr")).toEqual({
      code: "command_refused",
      detail: "écriture refusée",
    });
  });

  it("reports a write the daemon could not reach as that failure", async () => {
    daemon.runCommand.mockResolvedValue({
      ok: false,
      failure: { code: "daemon_unreachable", detail: "socket" },
    });
    expect(await writeLearnSetting(true, "fr")).toEqual({
      code: "daemon_unreachable",
      detail: "socket",
    });
  });

  it("reports an accepted write as no failure", async () => {
    daemon.runCommand.mockResolvedValue(done("ok"));
    expect(await writeLearnSetting(true, "fr")).toBeNull();
  });
});
