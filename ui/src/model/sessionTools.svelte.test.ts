import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { agentlessRegistry, mcpAgents } from "../fixture/mcp";
import { parseSessionListing, type Session } from "./sessions";
import { SessionTools } from "./sessionTools.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const health = {
  readSelfTools: async () => ({ ok: true as const, value: { kind: "absent" as const } }),
};

let refusing: boolean;
let stop = () => {};
afterEach(() => stop());

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

beforeEach(() => {
  refusing = false;
  daemon.runCommand.mockReset().mockImplementation(async (argv: string[]) => {
    const line = argv.join(" ");
    if (line.startsWith("mcp list")) {
      return done(JSON.stringify(agentlessRegistry));
    }
    if (line.startsWith("agent list")) {
      return done(JSON.stringify(mcpAgents));
    }
    if (line.startsWith("mcp weight")) {
      return done("[]");
    }
    return refusing
      ? { ok: true, reply: { kind: "refused", reason: "non", notice: null } }
      : done("");
  });
});

function asked(prefix: string): string[] {
  return daemon.runCommand.mock.calls
    .map(([argv]) => (argv as string[]).join(" "))
    .filter((line) => line.startsWith(prefix));
}

function sessionRow(name: string, agent: string, mcp?: object): Session {
  const row = {
    id: name,
    incarnation: "i1",
    name,
    agent,
    project: "herrscher",
    repo: "herrscher",
    status: "running",
    worktree: "/w",
    gateways: [],
    host: "",
    branch: "",
    account: "",
    resumable: true,
    usage: { cost: 0 },
    ...(mcp ? { mcp } : {}),
  };
  const [read] = parseSessionListing(JSON.stringify([row]))?.sessions ?? [];
  if (read === undefined) {
    throw new Error("the session did not parse");
  }
  return read;
}

async function settle() {
  for (let turn = 0; turn < 3; turn += 1) {
    flushSync();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function mounted(first: Session, opened = false) {
  let session = $state.raw(first);
  let tools!: SessionTools;
  stop = $effect.root(() => {
    tools = new SessionTools({
      language: "fr",
      health,
      online: () => true,
      session: () => session,
      ancestors: () => [],
      refresh: async () => {},
      opened,
    });
  });
  await settle();
  return {
    tools,
    turnTo: async (next: Session) => {
      session = next;
      await settle();
    },
  };
}

describe("SessionTools", () => {
  it("starts no server to weigh an agent until the window opens", async () => {
    const { tools } = await mounted(sessionRow("weighed", "Companion"));
    expect(asked("mcp weight")).toEqual([]);
    tools.show();
    await settle();
    expect(asked("mcp weight")).toEqual(["mcp weight --agent=Companion --json"]);
  });

  it("closes the window of a session when another one is shown", async () => {
    const { tools, turnTo } = await mounted(sessionRow("first", "claude"), true);
    expect(tools.open).toBe(true);
    await turnTo(sessionRow("second", "claude"));
    expect(tools.open).toBe(false);
  });

  it("keeps an accepted cut for its session alone when the daemon announces none", async () => {
    const { tools, turnTo } = await mounted(sessionRow("cutting", "claude"));
    expect(await tools.use("github", false)).toBe(true);
    expect([...tools.off]).toEqual(["github"]);
    await turnTo(sessionRow("untouched", "claude"));
    expect([...tools.off]).toEqual([]);
    await turnTo(sessionRow("cutting", "claude"));
    await tools.use("github", true);
    expect([...tools.off]).toEqual([]);
  });

  it("keeps the server on when the daemon refuses the cut", async () => {
    const { tools } = await mounted(sessionRow("refused", "claude"));
    refusing = true;
    expect(await tools.use("github", false)).toBe(false);
    expect([...tools.off]).toEqual([]);
    expect(tools.write.failure).not.toBeNull();
  });

  it("believes the cuts the daemon announces over its own memory", async () => {
    const { tools, turnTo } = await mounted(sessionRow("announced", "claude"));
    await tools.use("github", false);
    await turnTo(sessionRow("announced", "claude", { off: ["playwright"] }));
    expect([...tools.off]).toEqual(["playwright"]);
    expect(tools.cutsAnnounced).toBe(true);
  });
});
