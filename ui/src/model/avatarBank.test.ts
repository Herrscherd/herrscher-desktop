import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { loadBankAvatars } from "./avatarBank";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  ...daemon,
}));

const failure = { code: "daemon_unreachable", detail: "" } as const;

const done = (value: unknown): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
});

function pageWith(hash: string) {
  const entry = { id: 1, project: "p", collection: "c", name: hash, image: { hash } };
  return done({ entries: [entry], total: 1, next: null });
}

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("loadBankAvatars", () => {
  it("gathers the images of every bank under the value an avatar takes", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      argv[1] === "list"
        ? done([
            { name: "studio", kind: "x" },
            { name: "perso", kind: "x" },
          ])
        : pageWith(argv.includes("--bank=studio") ? "aa" : "bb"),
    );
    expect(await loadBankAvatars(["imagebank"], "fr")).toEqual({
      ok: true,
      value: ["imagebank:studio:aa", "imagebank:perso:bb"],
    });
  });

  it("reports the failure of a bank rather than an empty choice", async () => {
    daemon.runCommand.mockImplementation(async (argv: string[]) =>
      argv[1] === "list" ? done([{ name: "studio", kind: "x" }]) : { ok: false, failure },
    );
    expect(await loadBankAvatars(["imagebank"], "fr")).toEqual({ ok: false, failure });
  });
});
