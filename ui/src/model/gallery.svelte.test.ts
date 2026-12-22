import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { Gallery } from "./gallery.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", () => daemon);

const done = (value: unknown): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text: JSON.stringify(value), notice: null, output: null },
});

const refused: CommandOutcome = {
  ok: true,
  reply: { kind: "refused", reason: "bank closed", notice: null },
};

const proposal = {
  id: "p1",
  operation: "triage",
  target: "studio",
  proposer: "casino-sprites",
  paths: { lot: "enderbot/casino" },
  values: { changes: JSON.stringify([{ id: 1, status: "keep" }]) },
};

function entry(id: number, hash: string) {
  return { id, project: "enderbot", collection: "casino", name: hash, image: { hash } };
}

const replies = new Map<string, unknown>();
const sent: string[][] = [];

function commandsOf(verb: string): string[][] {
  return sent.filter((argv) => argv[1] === verb);
}

beforeEach(() => {
  sent.length = 0;
  replies.clear();
  replies.set("list", [
    { name: "studio", kind: "imagebank", folders: [], default: "none", agents: { pixel: "read" } },
  ]);
  replies.set("overview", { total: 1, counts: {}, projects: [] });
  replies.set("search", { entries: [], total: 0, next: null });
  replies.set("proposals", [proposal]);
  daemon.runCommand.mockReset();
  daemon.runCommand.mockImplementation((argv: string[]) => {
    sent.push(argv);
    const reply = replies.get(argv[1] ?? "");
    return Promise.resolve(reply === undefined ? refused : done(reply));
  });
});

async function started(): Promise<Gallery> {
  const gallery = new Gallery("images", "en", { project: "enderbot", collection: "casino" });
  await gallery.start();
  return gallery;
}

describe("applying a proposed triage", () => {
  it("signs with the session that proposed it, then drops the proposal", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    await gallery.applyTriage();
    expect(commandsOf("triage")[0]).toEqual(expect.arrayContaining(["--author", "casino-sprites"]));
    expect(commandsOf("ignore")).toHaveLength(1);
  });

  it("keeps the proposal when the bank refuses the triage", async () => {
    replies.set("ignore", {});
    const gallery = await started();
    await gallery.applyTriage();
    expect(commandsOf("triage")).toHaveLength(1);
    expect(commandsOf("ignore")).toHaveLength(0);
    expect(gallery.actionFailure).toEqual({ code: "command_refused", detail: "bank closed" });
    expect(gallery.proposal?.id).toBe("p1");
  });
});

describe("the pages of the gallery", () => {
  it("follows the cursor of the bank and keeps the total of the first page", async () => {
    replies.set("proposals", []);
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    replies.set("search", { entries: [entry(1, "first")], total: null, next: null });
    await gallery.loadMore();
    expect(commandsOf("search").at(-1)).toEqual(
      expect.arrayContaining(["--after", "1764583200000.2"]),
    );
    expect(gallery.entries.map((shown) => shown.id)).toEqual([2, 1]);
    expect(gallery.total).toBe(2);
    const asked = commandsOf("search").length;
    await gallery.loadMore();
    expect(commandsOf("search")).toHaveLength(asked);
  });
});

describe("the images kept in memory", () => {
  it("drops those a new search no longer shows", async () => {
    replies.set("proposals", []);
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    const gallery = await started();
    await vi.waitFor(() => expect(Object.keys(gallery.images)).toEqual(["first"]));
    replies.set("search", { entries: [entry(2, "second")], total: 1, next: null });
    await gallery.search();
    await vi.waitFor(() => expect(Object.keys(gallery.images)).toEqual(["second"]));
  });
});

describe("storing images", () => {
  it("says nothing was tried while another write runs", async () => {
    const gallery = await started();
    gallery.busy = true;
    expect(await gallery.store("enderbot/casino", ["/tmp/dice.png"])).toBeNull();
    expect(commandsOf("store")).toHaveLength(0);
  });
});
