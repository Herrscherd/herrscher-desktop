import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { approvePullRequest, mergePullRequest, requestChanges } from "./reviewActions";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const head = "43501bf516c56bea4fbdc1f4a85d19e855fe9e08";
const accepted: CommandOutcome = {
  ok: true,
  reply: { kind: "done", text: "", notice: null, output: null },
};
const headMoved: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "la tête de la pull request #286 a changé", notice: null },
};

beforeEach(() => {
  daemon.runCommand.mockReset();
  daemon.runCommand.mockResolvedValue(accepted);
});

const decisions = [
  ["approve", () => approvePullRequest("protocole", head, "fr")],
  ["request-changes", () => requestChanges("protocole", head, "Renommer Kind", "fr")],
  ["merge", () => mergePullRequest("protocole", head, "fr")],
] as const;

describe("decisions on a pull request", () => {
  it.each(decisions)("%s names the head the person was shown", async (verb, decide) => {
    await expect(decide()).resolves.toBeNull();
    const argv: string[] = daemon.runCommand.mock.calls[0]?.[0];
    expect(argv.slice(0, 3)).toEqual(["session", "pr", verb]);
    expect(argv).toContain(`--confirm=${head}`);
  });

  it.each(decisions)("%s hands back the refusal of a head that moved", async (_verb, decide) => {
    daemon.runCommand.mockResolvedValue(headMoved);
    expect(JSON.stringify(await decide())).toContain("a changé");
  });
});
