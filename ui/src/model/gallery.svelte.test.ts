import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import type { BankEntry } from "./gallery";
import { Gallery } from "./gallery.svelte";
import type { GallerySource } from "./galleryArgv";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  ...daemon,
}));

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

function crowdOf(size: number) {
  return Array.from({ length: size }, (_, index) => entry(index + 1, `hash${index}`));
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

type Settle = (outcome: CommandOutcome) => void;

function holdNext(verb: string, after = 0): Settle[] {
  const held: Settle[] = [];
  const answer = daemon.runCommand.getMockImplementation();
  let passed = 0;
  daemon.runCommand.mockImplementation((argv: string[]) => {
    if (argv[1] === verb && held.length === 0) {
      if (passed === after) {
        sent.push(argv);
        return new Promise<CommandOutcome>((resolve) => held.push(resolve));
      }
      passed += 1;
    }
    return answer?.(argv);
  });
  return held;
}

function holdEvery(verb: string): Settle[] {
  const held: Settle[] = [];
  const answer = daemon.runCommand.getMockImplementation();
  daemon.runCommand.mockImplementation((argv: string[]) => {
    if (argv[1] !== verb) {
      return answer?.(argv);
    }
    sent.push(argv);
    return new Promise<CommandOutcome>((resolve) => held.push(resolve));
  });
  return held;
}

async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function sorting(): Promise<Gallery> {
  const gallery = await started();
  gallery.openTriage();
  await vi.waitFor(() => expect(gallery.lotRead).toBe(true));
  return gallery;
}

function firstOf(gallery: Gallery): BankEntry {
  const [shown] = gallery.entries;
  if (shown === undefined) {
    throw new Error("no entry");
  }
  return shown;
}

const images: GallerySource = { family: "images", writes: ["annotate", "store", "triage"] };

async function started(source = images): Promise<Gallery> {
  const gallery = new Gallery(source, "en", { project: "enderbot", collection: "casino" });
  await gallery.start();
  return gallery;
}

describe("applying a proposed triage", () => {
  beforeEach(() => {
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
  });

  it("signs with the session that proposed it, then drops the proposal", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await sorting();
    await gallery.applyTriage();
    expect(commandsOf("triage")[0]).toEqual(expect.arrayContaining(["--author=casino-sprites"]));
    expect(commandsOf("ignore")).toHaveLength(1);
  });

  it("keeps the proposal when the bank refuses the triage", async () => {
    replies.set("ignore", {});
    const gallery = await sorting();
    await gallery.applyTriage();
    expect(commandsOf("triage")).toHaveLength(1);
    expect(commandsOf("ignore")).toHaveLength(0);
    expect(gallery.actionFailure).toEqual({ code: "command_refused", detail: "bank closed" });
    expect(gallery.proposal?.id).toBe("p1");
  });

  it("sends the verdict the operator corrected", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await sorting();
    gallery.revise(1, "reject");
    await gallery.applyTriage();
    const argv = commandsOf("triage")[0] ?? [];
    const changes = JSON.parse(
      argv.find((part) => part.startsWith("--changes="))?.slice(10) ?? "[]",
    );
    expect(changes).toMatchObject([{ id: 1, status: "reject" }]);
  });

  it("ignores a verdict corrected once the triage is on its way", async () => {
    const gallery = await sorting();
    const held = holdNext("triage");
    const applied = gallery.applyTriage();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    gallery.revise(1, "reject");
    held[0]?.(refused);
    await applied;
    expect(gallery.edits.size).toBe(0);
  });

  it("reads the lot to its end before it applies the triage", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const held = holdNext("search", 1);
    gallery.openTriage();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    expect(gallery.unseenChanges).toBe(1);
    replies.set("search", { entries: [], total: null, next: null });
    const applied = gallery.applyTriage();
    await settled();
    expect(commandsOf("triage")).toHaveLength(0);
    held[0]?.(done({ entries: [entry(1, "first")], total: null, next: null }));
    await applied;
    expect(commandsOf("triage")).toHaveLength(1);
    expect(commandsOf("search")).toContainEqual(
      expect.arrayContaining(["--after=1764583200000.2"]),
    );
  });

  it("applies nothing when the triage was left while the lot was read", async () => {
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    gallery.leaveTriage();
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await applied;
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("reads the lot again when its first read failed", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    held[0]?.(refused);
    await vi.waitFor(() => expect(gallery.actionFailure).not.toBeNull());
    await gallery.applyTriage();
    expect(commandsOf("triage")).toHaveLength(1);
  });

  it("applies nothing when the lot can not be read either time", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    replies.delete("search");
    gallery.openTriage();
    await vi.waitFor(() => expect(gallery.actionFailure).not.toBeNull());
    const asked = commandsOf("search").length;
    await gallery.applyTriage();
    expect(commandsOf("search")).toHaveLength(asked + 1);
    expect(gallery.lotRead).toBe(false);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("applies nothing once the operator dropped the triage, even when the drop is refused", async () => {
    replies.set("triage", {});
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    await gallery.dropTriage();
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await applied;
    expect(gallery.proposal?.id).toBe("p1");
    expect(commandsOf("ignore")).toHaveLength(1);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("never applies a verdict on an image the lot does not hold", async () => {
    replies.set("search", { entries: [entry(2, "second")], total: 1, next: null });
    const gallery = await started();
    gallery.openTriage();
    await vi.waitFor(() => expect(gallery.lotRead).toBe(true));
    await gallery.applyTriage();
    expect(gallery.unseenChanges).toBe(1);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("leaves the triage of another lot open when a drop ends after the move", async () => {
    replies.set("proposals", [proposal, { ...proposal, id: "p2", paths: { lot: "enderbot/bar" } }]);
    const gallery = await sorting();
    const held = holdNext("ignore");
    const dropped = gallery.dropTriage();
    gallery.goTo({ project: "enderbot", collection: "bar" });
    gallery.openTriage();
    held[0]?.(done({}));
    await dropped;
    expect(gallery.showsTriage).toBe(true);
    expect(gallery.proposal?.id).toBe("p2");
  });

  it("ignores the lot read before the move to another one", async () => {
    replies.set("proposals", [proposal, { ...proposal, id: "p2", paths: { lot: "enderbot/bar" } }]);
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    gallery.goTo({ project: "enderbot", collection: "bar" });
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await settled();
    expect(gallery.lotEntries).toEqual([]);
  });

  it("applies nothing when the triage was left then opened again while the lot was read", async () => {
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    gallery.leaveTriage();
    gallery.openTriage();
    gallery.revise(1, "reject");
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await applied;
    await settled();
    expect(gallery.lotRead).toBe(true);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("applies nothing when the end of the lot shows that an image is missing", async () => {
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    held[0]?.(done({ entries: [entry(2, "second")], total: 1, next: null }));
    await applied;
    expect(gallery.lacksImages).toBe(true);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("applies nothing when the agent proposed another triage while the lot was read", async () => {
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    gallery.proposals = gallery.proposals.map((shown) => ({ ...shown, id: "p2" }));
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await applied;
    expect(gallery.lotRead).toBe(true);
    expect(commandsOf("triage")).toHaveLength(0);
  });

  it("sends the triage once when it is asked twice", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    const held = holdNext("search");
    gallery.openTriage();
    const applied = [gallery.applyTriage(), gallery.applyTriage()];
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await Promise.all(applied);
    expect(commandsOf("triage")).toHaveLength(1);
  });

  it("can not be applied again while the bank writes it", async () => {
    const gallery = await sorting();
    const held = holdNext("triage");
    const applied = gallery.applyTriage();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    expect(gallery.canApply).toBe(false);
    held[0]?.(refused);
    await applied;
    expect(gallery.canApply).toBe(true);
  });

  it("waits for a verdict being written before it applies the triage", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    const lot = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    const annotation = holdNext("annotate");
    const written = gallery.annotate(firstOf(gallery), { rating: 3 });
    lot[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await vi.waitFor(() => expect(annotation).toHaveLength(1));
    await settled();
    expect(commandsOf("triage")).toHaveLength(0);
    annotation[0]?.(done({ entry: entry(1, "first"), journal: [], near: [] }));
    await Promise.all([written, applied]);
    expect(commandsOf("triage")).toHaveLength(1);
  });

  it("waits for an import started while the lot was read", async () => {
    replies.set("triage", {});
    replies.set("ignore", {});
    const gallery = await started();
    const lot = holdNext("search");
    gallery.openTriage();
    const applied = gallery.applyTriage();
    const file = holdNext("store");
    const stored = gallery.store("enderbot/bar", ["/tmp/a.png"]);
    lot[0]?.(refused);
    await settled();
    expect(commandsOf("triage")).toHaveLength(0);
    file[0]?.(done({}));
    await Promise.all([stored, applied]);
    expect(commandsOf("triage")).toHaveLength(1);
  });

  it("takes a corrected verdict while a folder is imported", async () => {
    const gallery = await sorting();
    const held = holdNext("store");
    const stored = gallery.store("enderbot/bar", ["/tmp/a.png"]);
    gallery.revise(1, "reject");
    expect(gallery.edits.get(1)).toBe("reject");
    expect(gallery.canApply).toBe(false);
    held[0]?.(refused);
    await stored;
  });

  it("leaves the triage of another lot open when an apply ends after the move", async () => {
    replies.set("proposals", [proposal, { ...proposal, id: "p2", paths: { lot: "enderbot/bar" } }]);
    replies.set("ignore", {});
    const gallery = await sorting();
    const held = holdNext("triage");
    const applied = gallery.applyTriage();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    gallery.goTo({ project: "enderbot", collection: "bar" });
    gallery.openTriage();
    held[0]?.(done({}));
    await applied;
    expect(gallery.showsTriage).toBe(true);
    expect(gallery.proposal?.id).toBe("p2");
  });

  it("reads a lot of several pages whole", async () => {
    const gallery = await started();
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const held = holdNext("search", 1);
    gallery.openTriage();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    held[0]?.(done({ entries: [entry(1, "first")], total: null, next: null }));
    await vi.waitFor(() => expect(gallery.lotRead).toBe(true));
    expect(gallery.lotEntries.map((shown) => shown.id)).toEqual([2, 1]);
  });

  it("forgets the corrected verdicts once left", async () => {
    const gallery = await sorting();
    gallery.revise(1, "reject");
    gallery.leaveTriage();
    expect(gallery.edits.size).toBe(0);
  });

  it("frees the images of the lot once left", async () => {
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: [entry(2, "second")], total: 1, next: null });
    const gallery = await started();
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    gallery.openTriage();
    await vi.waitFor(() => expect(Object.keys(gallery.images).sort()).toEqual(["first", "second"]));
    gallery.leaveTriage();
    expect(Object.keys(gallery.images)).toEqual(["second"]);
  });

  it("frees the lot once left", async () => {
    const gallery = await sorting();
    gallery.leaveTriage();
    expect(gallery.lotEntries).toEqual([]);
    expect(gallery.lotRead).toBe(false);
  });
});

describe("replies that arrive late", () => {
  beforeEach(() => replies.set("proposals", []));

  it("keeps the last search asked", async () => {
    const gallery = await started();
    const held = holdNext("search");
    const first = gallery.search();
    replies.set("search", { entries: [entry(2, "second")], total: 1, next: null });
    await gallery.search();
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await first;
    expect(gallery.entries.map((shown) => shown.id)).toEqual([2]);
  });

  it("asks for no next page while a search runs", async () => {
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    const held = holdNext("search");
    const searching = gallery.search();
    const asked = commandsOf("search").length;
    await gallery.loadMore();
    expect(commandsOf("search")).toHaveLength(asked);
    held[0]?.(done({ entries: [], total: 0, next: null }));
    await searching;
  });

  it("asks once for a page and drops it when a search came after", async () => {
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    const held = holdNext("search");
    const more = gallery.loadMore();
    await gallery.loadMore();
    expect(commandsOf("search")).toHaveLength(2);
    replies.set("search", { entries: [entry(3, "third")], total: 1, next: null });
    await gallery.search();
    held[0]?.(done({ entries: [entry(1, "first")], total: null, next: null }));
    await more;
    expect(gallery.entries.map((shown) => shown.id)).toEqual([3]);
  });

  it("shows the detail of the last image picked", async () => {
    const gallery = await started();
    const held = holdNext("show");
    const first = gallery.show(1);
    replies.set("show", { entry: entry(2, "second"), journal: [], near: [] });
    await gallery.show(2);
    held[0]?.(done({ entry: entry(1, "first"), journal: [], near: [] }));
    await first;
    expect(gallery.detail?.entry.id).toBe(2);
  });

  it("reads again what a write made stale", async () => {
    const kept = { ...entry(1, "first"), annotation: { status: "keep" } };
    replies.set("annotate", { entry: kept, journal: [], near: [] });
    replies.set("search", { entries: [kept], total: 1, next: null });
    const gallery = await started();
    const shown = firstOf(gallery);
    const held = holdNext("search");
    const searching = gallery.search();
    await gallery.annotate(shown, { status: "keep" });
    held[0]?.(done({ entries: [entry(1, "first")], total: 1, next: null }));
    await searching;
    expect(gallery.entries[0]?.verdict).toBe("keep");
  });

  it.each([
    ["an import", (gallery: Gallery) => gallery.store("enderbot/casino", ["/tmp/a.png"])],
    ["a dropped triage", (gallery: Gallery) => gallery.dropTriage()],
  ])("reads again the detail that %s made stale", async (_, write) => {
    replies.set("proposals", [proposal]);
    replies.set("store", {});
    replies.set("ignore", {});
    replies.set("show", { entry: entry(1, "new"), journal: [], near: [] });
    const gallery = await started();
    const held = holdNext("show");
    const showing = gallery.show(1);
    await write(gallery);
    held[0]?.(done({ entry: entry(1, "old"), journal: [], near: [] }));
    await showing;
    expect(gallery.detail?.entry.name).toBe("new");
  });

  it("keeps the images on screen when only the overview fails", async () => {
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    replies.delete("overview");
    const gallery = await started();
    expect(gallery.failure).toBeNull();
    expect(gallery.actionFailure).toEqual({ code: "command_refused", detail: "bank closed" });
    expect(gallery.entries).toHaveLength(1);
  });

  it("asks for the next page of a new search while an old page is still on its way", async () => {
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    const held = holdNext("search");
    const old = gallery.loadMore();
    await gallery.search();
    replies.set("search", { entries: [entry(1, "first")], total: null, next: null });
    await gallery.loadMore();
    expect(gallery.entries.map((shown) => shown.id)).toEqual([2, 1]);
    held[0]?.(done({ entries: [entry(9, "late")], total: null, next: null }));
    await old;
    expect(gallery.entries.map((shown) => shown.id)).toEqual([2, 1]);
  });
});

describe("annotating an image", () => {
  beforeEach(() => {
    replies.set("proposals", []);
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    replies.set("annotate", { entry: entry(1, "first"), journal: [], near: [] });
  });

  it("shows the verdict and the rating before the bank answers", async () => {
    const gallery = await started();
    const shown = firstOf(gallery);
    const held = holdNext("annotate");
    const written = [
      gallery.annotate(shown, { status: "keep" }),
      gallery.annotate(shown, { rating: 4 }),
    ];
    await vi.waitFor(() => expect(held).toHaveLength(1));
    expect(gallery.statusOf(shown)).toBe("keep");
    expect(gallery.ratingOf(shown)).toBe(4);
    held[0]?.(refused);
    expect(await Promise.all(written)).toEqual([false, true]);
    expect(gallery.statusOf(shown)).toBe("unreviewed");
    expect(gallery.actionFailure).toEqual({ code: "command_refused", detail: "bank closed" });
  });

  it("writes only the last of the verdicts picked while the bank answers", async () => {
    const gallery = await started();
    const shown = firstOf(gallery);
    const held = holdNext("annotate");
    const first = gallery.annotate(shown, { status: "keep" });
    await vi.waitFor(() => expect(held).toHaveLength(1));
    const others = [
      gallery.annotate(shown, { status: "maybe" }),
      gallery.annotate(shown, { status: "reject" }),
    ];
    expect(commandsOf("annotate")).toHaveLength(1);
    held[0]?.(done({ entry: entry(1, "first"), journal: [], near: [] }));
    await Promise.all([first, ...others]);
    const picked = commandsOf("annotate").map((argv) =>
      argv.find((part) => part.startsWith("--status="))?.slice(9),
    );
    expect(picked).toEqual(["keep", "reject"]);
  });

  it.each([
    [[{ tag: "red" }, { tag: "red" }], ["--tag=red"]],
    [
      [{ tag: "red" }, { untag: "red" }, { tag: "red" }],
      ["--tag=red", "--untag=red", "--tag=red"],
    ],
    [
      [{ tag: "red" }, { tag: "blue" }, { tag: "red" }],
      ["--tag=red", "--tag=blue"],
    ],
    [
      [{ rating: 3 }, { tag: "red" }],
      ["--rating=3", "--tag=red"],
    ],
  ])("sends %j as %j", async (changes, flags) => {
    const gallery = await started();
    const shown = firstOf(gallery);
    await Promise.all(changes.map((change) => gallery.annotate(shown, change)));
    expect(commandsOf("annotate").map((argv) => argv.slice(2))).toEqual(
      flags.map((flag) => ["--bank=studio", "--lot=enderbot/casino", "--entry=1", flag, "--json"]),
    );
  });

  it("answers a repeated tag with the result of the first one", async () => {
    const gallery = await started();
    const shown = firstOf(gallery);
    const held = holdNext("annotate");
    const answers = [
      gallery.annotate(shown, { tag: "red" }),
      gallery.annotate(shown, { rating: 4 }),
      gallery.annotate(shown, { tag: "red" }),
    ];
    await vi.waitFor(() => expect(held).toHaveLength(1));
    held[0]?.(refused);
    expect(await Promise.all(answers)).toEqual([false, true, false]);
  });

  it("writes the same tag on two images", async () => {
    replies.set("search", {
      entries: [entry(1, "first"), entry(2, "second")],
      total: 2,
      next: null,
    });
    const gallery = await started();
    await Promise.all(gallery.entries.map((shown) => gallery.annotate(shown, { tag: "red" })));
    expect(commandsOf("annotate")).toHaveLength(2);
  });

  it("counts the bank again once after several changes", async () => {
    const gallery = await started();
    const shown = firstOf(gallery);
    const counted = commandsOf("overview").length;
    await Promise.all([
      gallery.annotate(shown, { status: "keep" }),
      gallery.annotate(shown, { rating: 4 }),
    ]);
    await settled();
    expect(commandsOf("overview")).toHaveLength(counted + 1);
  });

  it("lets no triage be applied before it is written", async () => {
    replies.set("proposals", [proposal]);
    const gallery = await sorting();
    const held = holdNext("annotate");
    const written = gallery.annotate(firstOf(gallery), { status: "keep" });
    expect(gallery.canApply).toBe(false);
    await vi.waitFor(() => expect(held).toHaveLength(1));
    held[0]?.(done({ entry: entry(1, "first"), journal: [], near: [] }));
    await written;
    expect(gallery.canApply).toBe(true);
  });
});

describe("the text searched", () => {
  it("follows the operator through filters and folders until it is cleared", async () => {
    const gallery = await started();
    gallery.query = "dice";
    gallery.narrow({ verdict: "keep" });
    expect(gallery.scope.find).toBe("dice");
    gallery.query = "dice gold";
    gallery.goTo({ project: "enderbot" });
    expect(gallery.scope.find).toBe("dice gold");
    gallery.narrow({ find: "" });
    expect(gallery.query).toBe("");
  });
});

describe("what the gallery says of the bank", () => {
  it("tells a bank still read from a served one", async () => {
    const gallery = new Gallery(images, "en", {});
    expect(gallery.standing).toBe("loading");
    await gallery.start();
    expect(gallery.standing).toBe("served");
  });

  it("tells a missing bank from one that does not answer", async () => {
    replies.set("list", []);
    expect((await started()).standing).toBe("absent");
    replies.delete("list");
    expect((await started()).standing).toBe("unreachable");
  });

  it("calls the bank unreachable when its overview fails, until a retry succeeds", async () => {
    const overview = replies.get("overview");
    replies.delete("overview");
    const gallery = await started();
    expect(gallery.standing).toBe("unreachable");
    replies.set("overview", overview);
    await gallery.retry();
    expect(gallery.standing).toBe("served");
  });
});

describe("the search the images on screen answer", () => {
  it("changes when the narrowed images arrive, not when a page is added or read again", async () => {
    replies.set("proposals", []);
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    const first = gallery.listedScope;
    await gallery.loadMore();
    await gallery.search();
    expect(gallery.listedScope).toBe(first);
    const held = holdNext("search");
    gallery.narrow({ verdict: "keep" });
    expect(gallery.listedScope).toBe(first);
    held[0]?.(done({ entries: [], total: 0, next: null }));
    await vi.waitFor(() => expect(gallery.listedScope.verdict).toBe("keep"));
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
      expect.arrayContaining(["--after=1764583200000.2"]),
    );
    expect(gallery.entries.map((shown) => shown.id)).toEqual([2, 1]);
    expect(gallery.total).toBe(2);
    const asked = commandsOf("search").length;
    await gallery.loadMore();
    expect(commandsOf("search")).toHaveLength(asked);
  });

  it("goes on to the third page", async () => {
    replies.set("proposals", []);
    replies.set("search", { entries: [entry(3, "third")], total: 3, next: "1764583200000.3" });
    const gallery = await started();
    replies.set("search", { entries: [entry(2, "second")], total: null, next: "1764583200000.2" });
    await gallery.loadMore();
    replies.set("search", { entries: [entry(1, "first")], total: null, next: null });
    await gallery.loadMore();
    expect(gallery.entries.map((shown) => shown.id)).toEqual([3, 2, 1]);
  });
});

describe("the images kept in memory", () => {
  it("frees those far from the screen and reads them again on the way back", async () => {
    replies.set("proposals", []);
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: crowdOf(500), total: 500, next: null });
    const held = () => Object.keys(gallery.images);
    const gallery = await started();
    await vi.waitFor(() => expect(held()).toHaveLength(200));
    gallery.look(410, 430);
    await vi.waitFor(() => expect(held()).toContain("hash499"));
    expect(held()).toHaveLength(200);
    expect(held()).not.toContain("hash299");
    expect(held()).toContain("hash300");
    const read = commandsOf("content").length;
    gallery.look(420, 440);
    expect(commandsOf("content")).toHaveLength(read);
    gallery.look(0, 20);
    await vi.waitFor(() => expect(held()).toContain("hash0"));
  });

  it.each([
    ["a jump to pages never asked for", 410],
    ["a jump to pages already waiting", 150],
    ["a scroll inside the same pages", 60],
  ])("reads those on screen first after %s", async (_, from) => {
    replies.set("proposals", []);
    replies.set("search", { entries: crowdOf(500), total: 500, next: null });
    const contents = holdEvery("content");
    const gallery = await started();
    gallery.look(0, 20);
    gallery.look(from, from + 20);
    const already = contents.length;
    for (const settle of contents.splice(0)) {
      settle(refused);
    }
    await vi.waitFor(() => expect(commandsOf("content").length).toBeGreaterThan(already));
    expect(commandsOf("content")[already]).toEqual(expect.arrayContaining([`--hash=hash${from}`]));
  });

  it("asks for a refused image once while the same pages stay on screen", async () => {
    replies.set("proposals", []);
    replies.set("search", { entries: crowdOf(20), total: 20, next: null });
    const gallery = await started();
    await vi.waitFor(() => expect(commandsOf("content")).toHaveLength(20));
    await settled();
    gallery.look(0, 10);
    gallery.look(2, 12);
    await settled();
    expect(commandsOf("content")).toHaveLength(20);
  });

  it("reads each image once when the screen scrolls while others wait", async () => {
    replies.set("proposals", []);
    replies.set("search", { entries: crowdOf(20), total: 20, next: null });
    const contents = holdEvery("content");
    const gallery = await started();
    gallery.look(0, 10);
    gallery.look(2, 12);
    await vi.waitFor(() => {
      for (const settle of contents.splice(0)) {
        settle(done({ format: "png", data: "AAAA" }));
      }
      expect(Object.keys(gallery.images)).toHaveLength(20);
    });
    await settled();
    expect(commandsOf("content")).toHaveLength(20);
  });

  it("reads those of the next page once it arrives", async () => {
    replies.set("proposals", []);
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: [entry(2, "second")], total: 2, next: "1764583200000.2" });
    const gallery = await started();
    replies.set("search", { entries: [entry(1, "first")], total: null, next: null });
    await gallery.loadMore();
    await vi.waitFor(() => expect(Object.keys(gallery.images)).toEqual(["second", "first"]));
  });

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

  it("keeps an image both searches show, without reading it again", async () => {
    replies.set("proposals", []);
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    const gallery = await started();
    await vi.waitFor(() => expect(Object.keys(gallery.images)).toEqual(["first"]));
    await gallery.search();
    await settled();
    expect(Object.keys(gallery.images)).toEqual(["first"]);
    expect(commandsOf("content")).toHaveLength(1);
  });

  it("forgets an image whose content arrives after it left the screen", async () => {
    replies.set("proposals", []);
    replies.set("content", { format: "png", data: "AAAA" });
    replies.set("search", { entries: [entry(1, "first")], total: 1, next: null });
    const held = holdNext("content");
    const gallery = await started();
    replies.set("search", { entries: [entry(2, "second")], total: 1, next: null });
    await gallery.search();
    held[0]?.(done({ format: "png", data: "AAAA" }));
    await settled();
    expect(Object.keys(gallery.images)).toEqual(["second"]);
  });

  it("never reads an image that left the screen while it waited its turn", async () => {
    replies.set("proposals", []);
    const crowd = crowdOf(8);
    replies.set("search", { entries: crowd, total: 8, next: null });
    const held = holdEvery("content");
    const gallery = await started();
    const reading = held.length;
    expect(reading).toBeLessThan(crowd.length);
    replies.set("search", { entries: [], total: 0, next: null });
    await gallery.search();
    for (const settle of held) {
      settle(done({ format: "png", data: "AAAA" }));
    }
    await settled();
    expect(commandsOf("content")).toHaveLength(reading);
  });
});

describe("storing images", () => {
  it("goes on after a refused file and names it", async () => {
    const gallery = await started();
    replies.set("store", {});
    const held = holdNext("store");
    const storing = gallery.store("enderbot/casino", ["/tmp/a.png", "/tmp/b.png"]);
    held[0]?.(refused);
    expect(await storing).toEqual({
      stored: 1,
      refused: [
        { file: "/tmp/a.png", failure: { code: "command_refused", detail: "bank closed" } },
      ],
    });
    expect(commandsOf("store")).toHaveLength(2);
  });

  it("says nothing was tried while another write runs", async () => {
    const gallery = await started();
    const held = holdNext("store");
    const first = gallery.store("enderbot/casino", ["/tmp/a.png"]);
    expect(await gallery.store("enderbot/casino", ["/tmp/b.png"])).toBeNull();
    held[0]?.(refused);
    await first;
    expect(commandsOf("store")).toHaveLength(1);
  });
});

describe("the writes the plugin declared", () => {
  it("offers no other, and asks for no proposal without a triage", async () => {
    const gallery = await started({ family: "images", writes: ["store"] });
    expect(gallery.standing).toBe("served");
    expect(gallery.offers("store")).toBe(true);
    expect(gallery.offers("annotate")).toBe(false);
    expect(gallery.offers("triage")).toBe(false);
    expect(commandsOf("proposals")).toHaveLength(0);
    await started();
    expect(commandsOf("proposals")).toHaveLength(1);
  });
});
