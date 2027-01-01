import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import { discoveredParts } from "./discoveredText";
import type { SelfToolsCheck } from "./mcp";
import { parseDiscovered, parseProviderFiles, undeclaredFiles } from "./mcpBoard";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const claudeFile = { file: "/srv/.claude.json", label: "~/.claude.json" };
const codexFile = { file: "/srv/config.toml", label: "config.toml" };
const absent: SelfToolsCheck = { kind: "absent" };
const health = { readSelfTools: async () => ({ ok: true as const, value: absent }) };
const registered = { name: "linear", transport: "stdio", status: "connected" };

function done(value: unknown): CommandOutcome {
  return {
    ok: true,
    reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
  };
}

function verb(...path: string[]) {
  return { path, help: path.join(" "), params: [] };
}

function answering(replies: Record<string, unknown>): string[] {
  const asked: string[] = [];
  daemon.runCommand.mockImplementation(async (...call: unknown[]) => {
    const line = JSON.stringify(call);
    asked.push(line);
    const known = Object.keys(replies).find((key) =>
      key.split(" ").every((word) => line.includes(`"${word}"`)),
    );
    return done(known === undefined ? [] : replies[known]);
  });
  return asked;
}

let loadMCPBoard: typeof import("./mcpBoard").loadMCPBoard;

beforeEach(async () => {
  daemon.runCommand.mockReset();
  vi.resetModules();
  ({ loadMCPBoard } = await import("./mcpBoard"));
});

describe("parseDiscovered", () => {
  it("names a file by its path when the daemon gives no label", () => {
    expect(parseDiscovered('[{"file":"/srv/a.json","servers":["fs"]}]')).toEqual([
      { file: "/srv/a.json", label: "/srv/a.json", servers: ["fs"] },
    ]);
  });

  it("refuses the whole reading when one file has no path", () => {
    expect(parseDiscovered('[{"file":"/srv/a.json"},{"label":"b"}]')).toBeNull();
  });
});

describe("parseProviderFiles", () => {
  const row = { provider: "cursor", file: ".cursor/mcp.json", state: "consent" };

  it("reads where the file lives and whether git follows it", () => {
    expect(
      parseProviderFiles(JSON.stringify([{ ...row, scope: "worktree", tracked: true }])),
    ).toEqual([{ ...row, name: "cursor", section: "", worktree: true, tracked: true }]);
  });

  it("refuses a state it does not know rather than calling it up to date", () => {
    expect(parseProviderFiles(JSON.stringify([{ ...row, state: "maybe" }]))).toBeNull();
  });
});

describe("undeclaredFiles", () => {
  it("keeps only the servers the registry does not hold, and no file left empty", async () => {
    answering({ "mcp list": [registered] });
    const board = await loadMCPBoard(health, "fr");
    const registry = board.ok ? board.value.registry : [];
    expect(
      undeclaredFiles(
        [
          { ...claudeFile, servers: ["linear", "sentry"] },
          { ...codexFile, servers: ["linear"] },
        ],
        registry,
      ),
    ).toEqual([{ ...claudeFile, servers: ["sentry"] }]);
  });
});

describe("loadMCPBoard", () => {
  it("does not ask a daemon for what it does not announce", async () => {
    const asked = answering({ "mcp list": [registered] });
    const board = await loadMCPBoard(health, "fr");
    expect(board).toMatchObject({
      ok: true,
      value: { discovered: { ok: true, value: [] }, providers: { ok: true, value: [] } },
    });
    expect(asked.filter((line) => /discover|providers/.test(line))).toEqual([]);
  });

  it("reads what the daemon announces", async () => {
    answering({
      commands: [verb("mcp", "discover")],
      "mcp discover": [{ ...claudeFile, servers: ["sentry"] }],
    });
    const board = await loadMCPBoard(health, "fr");
    expect(board.ok && board.value.discovered).toEqual({
      ok: true,
      value: [{ ...claudeFile, servers: ["sentry"] }],
    });
  });
});

describe("discoveredParts", () => {
  const textOf = (...files: Parameters<typeof discoveredParts>[0]) =>
    discoveredParts(files, "fr", translator("fr"));

  it("tells the files and the servers apart inside the sentence", () => {
    const parts = textOf(
      { ...claudeFile, servers: ["linear", "sentry"] },
      { ...codexFile, servers: ["fs"] },
    );
    expect(parts.map((part) => part.text).join("")).toBe(
      "3 serveurs trouvés dans ~/.claude.json et config.toml, pas encore dans le registre : linear, sentry, fs.",
    );
    expect(parts.filter((part) => part.kind === "file").map((part) => part.text)).toEqual([
      "~/.claude.json",
      "config.toml",
    ]);
  });

  it("counts once a server declared in two files", () => {
    const parts = textOf({ ...claudeFile, servers: ["fs"] }, { ...codexFile, servers: ["fs"] });
    expect(parts[0]?.text).toBe("1 serveur trouvé dans ");
  });
});
