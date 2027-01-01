import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { type LibrarySkill, parseSkillShelf } from "./skillLibrary";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const replies: Record<string, unknown> = {
  "skill list --json": [{ name: "rust-book", owner: "org:vsk" }],
  "agent list --json": [{ name: "Rin", tags: [], backend: "claude" }],
  "commands --json": [],
  "skill proposals --json": { proposals: null, unreadable: null },
  "skill usage --days=7 --json": { days: 7, skills: [] },
  "skill import --json": null,
  "skill repo list --json": null,
  "project list --json": [{ name: "neublox", root: "/w" }],
  "whoami --json": { name: "a", organisations: ["vsk"] },
};

function answering(given: Record<string, unknown>): string[] {
  const asked: string[] = [];
  daemon.runCommand.mockImplementation(async (argv: string[]): Promise<CommandOutcome> => {
    const line = argv.join(" ");
    asked.push(line);
    return line in given
      ? {
          ok: true,
          reply: { kind: "done", text: JSON.stringify(given[line]), notice: null, output: null },
        }
      : { ok: true, reply: { kind: "refused", reason: "refus", notice: null } };
  });
  return asked;
}

function without(line: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(replies).filter(([known]) => known !== line));
}

let model: typeof import("./skillBoard");

beforeEach(async () => {
  daemon.runCommand.mockReset();
  vi.resetModules();
  model = await import("./skillBoard");
});

describe("loadSkillBoard", () => {
  it("does not ask for the projections a daemon does not announce", async () => {
    const asked = answering(replies);
    const board = await model.loadSkillBoard("fr");
    expect(board).toMatchObject({
      ok: true,
      value: {
        projects: ["neublox"],
        organisations: ["vsk"],
        projections: { ok: true, value: [] },
      },
    });
    expect(asked.some((line) => line.startsWith("skill projections"))).toBe(false);
  });

  it("keeps the list readable when one of its companions is refused", async () => {
    answering(without("skill usage --days=7 --json"));
    expect(await model.loadSkillBoard("fr")).toMatchObject({
      ok: true,
      value: { usage: { ok: false }, found: { ok: true } },
    });
  });

  it("fails as a whole when the list is refused", async () => {
    answering(without("skill list --json"));
    expect((await model.loadSkillBoard("fr")).ok).toBe(false);
  });
});

describe("loadSkillRecord", () => {
  function skill(row: object): LibrarySkill {
    return parseSkillShelf(JSON.stringify([{ name: "a", ...row }]))?.skills[0] as LibrarySkill;
  }

  it.each([
    ["a skill outside the library", { origin: "installed" }],
    ["a skill the daemon cannot read", { owner: "me", unreadable: true }],
  ])("asks nothing for %s", async (_label, row) => {
    const asked = answering({});
    expect(await model.loadSkillRecord(skill(row), null, "fr")).toEqual({ ok: true, value: null });
    expect(asked).toEqual([]);
  });

  it("reads the sheet, the versions and the proposal on screen", async () => {
    answering({
      "skill show a --json": { body: "# a" },
      "skill versions a --json": [{ number: 1 }],
      "skill proposal a 2 --json": { skill: "a", id: 2, files: null },
    });
    expect(await model.loadSkillRecord(skill({ owner: "me" }), "2", "fr")).toMatchObject({
      ok: true,
      value: {
        sheet: { body: "# a" },
        versions: [{ number: 1 }],
        change: { proposal: { id: "2" } },
      },
    });
  });
});
