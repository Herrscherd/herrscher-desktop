import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "./call";
import { family, text } from "./declare";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  ...daemon,
}));

const pairVerb = family("probe").act("pair", {
  operands: ["ref", "target"] as const,
  params: { name: text(true) },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
  daemon.runCommand.mockResolvedValue({
    ok: true,
    reply: { kind: "done", text: "", notice: null, output: null },
  });
});

describe("act with operands", () => {
  it("sends the operands in order, before the named flags", async () => {
    await act(pairVerb, { name: "rin", operands: ["a", "-5"] }, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["probe", "pair", "a", "-5", "--name=rin"],
      "fr",
    );
  });

  it("refuses an operand that begins with a double dash before anything is sent", async () => {
    await expect(act(pairVerb, { name: "rin", operands: ["--x", "b"] }, "fr")).rejects.toThrow(
      /operand/,
    );
    expect(daemon.runCommand).not.toHaveBeenCalled();
  });
});
