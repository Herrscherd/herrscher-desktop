import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { loadAccountFallback } from "./accountFallback";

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

describe("loadAccountFallback", () => {
  it("reads an unset key as off", async () => {
    daemon.runCommand.mockResolvedValue(refused('config: no such key: "accounts.fallback"'));
    expect(await loadAccountFallback("fr")).toEqual({ ok: true, value: false });
  });

  it("reports any other refusal as a read failure, not as off", async () => {
    daemon.runCommand.mockResolvedValue(
      refused('config: the key crosses a value that is not an object: "accounts.fallback"'),
    );
    expect(await loadAccountFallback("fr")).toEqual({
      ok: false,
      failure: {
        code: "command_refused",
        detail: 'config: the key crosses a value that is not an object: "accounts.fallback"',
      },
    });
  });

  it("reads the stored value", async () => {
    daemon.runCommand.mockResolvedValue(done("true\n"));
    expect(await loadAccountFallback("fr")).toEqual({ ok: true, value: true });
  });
});
