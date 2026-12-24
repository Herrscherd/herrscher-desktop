import { beforeEach, describe, expect, it, vi } from "vitest";
import { runCommand } from "./daemon";

const bridge = vi.hoisted(() => ({ daemonCommand: vi.fn() }));

vi.mock("./bridge/commands", () => ({ commands: bridge }));
vi.mock("./bridge/channel", () => ({ Channel: class {} }));

const bridgeCodes = [
  "proxy_missing",
  "request_invalid",
  "pipe_broken",
  "daemon_unreachable",
  "reply_unreadable",
  "stream_ended",
  "listener_gone",
  "service_refused",
  "service_silent",
  "command_silent",
  "protocol_unsupported",
] as const;

describe("runCommand", () => {
  beforeEach(() => {
    bridge.daemonCommand.mockReset();
  });

  it.each(bridgeCodes)("keeps the bridge failure %s as it is", async (code) => {
    bridge.daemonCommand.mockRejectedValueOnce({ code, detail: "tube" });
    await expect(runCommand(["usage"], "fr")).resolves.toEqual({
      ok: false,
      failure: { code, detail: "tube" },
    });
  });

  it("reports a rejection that is no bridge failure as bridge_rejected, never as pipe_broken", async () => {
    bridge.daemonCommand.mockRejectedValueOnce("boom");
    await expect(runCommand(["usage"], "fr")).resolves.toMatchObject({
      ok: false,
      failure: { code: "bridge_rejected", detail: "boom" },
    });
  });

  it("reports a code the bridge does not declare as bridge_rejected", async () => {
    bridge.daemonCommand.mockRejectedValueOnce({ code: "melted", detail: "tube" });
    await expect(runCommand(["usage"], "fr")).resolves.toMatchObject({
      ok: false,
      failure: { code: "bridge_rejected" },
    });
  });
});
