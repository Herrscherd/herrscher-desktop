import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const placementVerb = { path: ["host", "placement"], help: "", params: [] };
const limitsVerb = { path: ["host", "limits"], help: "", params: [] };
const broken: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "non", notice: null },
};

function done(value: unknown): CommandOutcome {
  return {
    ok: true,
    reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
  };
}

function answering(replies: Record<string, CommandOutcome>): string[] {
  const asked: string[] = [];
  daemon.runCommand.mockImplementation(async (...call: unknown[]) => {
    const line = JSON.stringify(call);
    const known = Object.keys(replies).find((key) =>
      key.split(" ").every((word) => line.includes(`"${word}"`)),
    );
    asked.push(known ?? line);
    return known === undefined ? done([]) : replies[known];
  });
  return asked;
}

let loadHostBoard: typeof import("./hostBoard").loadHostBoard;
let setSharedFullPolicy: typeof import("./hostSettings").setSharedFullPolicy;
let localHost: typeof import("./hosts").localHost;

beforeEach(async () => {
  daemon.runCommand.mockReset();
  vi.resetModules();
  ({ loadHostBoard } = await import("./hostBoard"));
  ({ setSharedFullPolicy } = await import("./hostSettings"));
  ({ localHost } = await import("./hosts"));
});

describe("loadHostBoard", () => {
  it("asks for the placement only from a daemon that announces it", async () => {
    const asked = answering({ commands: done([]), "host placement": done({}) });
    const board = await loadHostBoard("fr");
    expect(board.ok && board.value).toMatchObject({ placement: null, keepsLimits: false });
    expect(asked).not.toContain("host placement");
  });

  it("gives the placement and the limits the daemon keeps", async () => {
    answering({
      commands: done([placementVerb, limitsVerb]),
      "host placement": done({ defaulthost: "build1", move: "turn" }),
    });
    const board = await loadHostBoard("fr");
    expect(board.ok && board.value).toMatchObject({
      placement: { ok: true, value: { defaultHost: "build1", move: "turn" } },
      keepsLimits: true,
    });
  });

  it("keeps the hosts on screen when only the projects are refused", async () => {
    answering({ "project list": broken });
    const board = await loadHostBoard("fr");
    expect(board.ok && board.value.hosts.length).toBe(1);
    expect(board.ok && board.value.projects.ok).toBe(false);
  });

  it("fails when the hosts are refused", async () => {
    answering({ "host list": broken });
    expect((await loadHostBoard("fr")).ok).toBe(false);
  });
});

describe("setSharedFullPolicy", () => {
  function remote(name: string, whenFull: "wait" | "refuse") {
    return { ...localHost(), name, local: false, whenFull };
  }

  it("writes only to the hosts that differ and stops at the first refusal", async () => {
    const remotes = [remote("a", "wait"), remote("b", "refuse"), remote("c", "refuse")];
    daemon.runCommand.mockResolvedValue(done(""));
    expect(await setSharedFullPolicy(remotes, "wait", "fr")).toBeNull();
    expect(daemon.runCommand).toHaveBeenCalledTimes(2);
    daemon.runCommand.mockReset().mockResolvedValue(broken);
    expect(await setSharedFullPolicy(remotes, "wait", "fr")).not.toBeNull();
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
  });
});
