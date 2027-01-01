import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  approvePullRequest,
  commentSessionLine,
  mergePullRequest,
  replyToLocalThread,
  requestChanges,
  resolveLocalThread,
} from "./reviewActions";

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

describe("comments on a session without pull request", () => {
  it("adds a line comment through session comment add", async () => {
    await expect(
      commentSessionLine("protocole", "core/new.go", 12, "Renommer", "fr"),
    ).resolves.toBeNull();
    const argv: string[] = daemon.runCommand.mock.calls[0]?.[0];
    expect(argv.slice(0, 3)).toEqual(["session", "comment", "add"]);
    expect(argv).toEqual(
      expect.arrayContaining(["--path=core/new.go", "--line=12", "--body=Renommer"]),
    );
  });

  it("replies to and resolves a local thread by its comment id", async () => {
    await replyToLocalThread("protocole", "c4", "Corrigé", "fr");
    await resolveLocalThread("protocole", "c4", "fr");
    const [reply, resolve]: string[][] = daemon.runCommand.mock.calls.map((call) => call[0]);
    expect(reply?.slice(0, 3)).toEqual(["session", "comment", "reply"]);
    expect(reply).toEqual(expect.arrayContaining(["--comment=c4", "--body=Corrigé"]));
    expect(resolve?.slice(0, 3)).toEqual(["session", "comment", "resolve"]);
    expect(resolve).toContain("--comment=c4");
  });

  it("hands back the refusal phrase of the daemon", async () => {
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "la ligne est hors du diff", notice: null },
    });
    expect(
      JSON.stringify(await commentSessionLine("protocole", "core/new.go", 12, "Renommer", "fr")),
    ).toContain("hors du diff");
  });
});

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
