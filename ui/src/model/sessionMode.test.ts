import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { loadSessionMode, setSessionMode } from "./sessionMode";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("the approval mode of an open session", () => {
  it("is read from the plain text the daemon answers", async () => {
    daemon.runCommand.mockResolvedValue(done("accept-edits\n"));
    expect(await loadSessionMode("inventaire", "fr")).toEqual({ ok: true, value: "accept-edits" });
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["session", "get-mode", "--name=inventaire"],
      "fr",
    );
  });

  it("falls back to asking when the daemon names a mode the app does not know", async () => {
    daemon.runCommand.mockResolvedValue(done("yolo"));
    expect(await loadSessionMode("inventaire", "fr")).toEqual({ ok: true, value: "ask" });
  });

  it("is written with the mode chosen", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    expect(await setSessionMode("inventaire", "plan", "fr")).toBeNull();
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["session", "set-mode", "--name=inventaire", "--mode=plan"],
      "fr",
    );
  });
});
