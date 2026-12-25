import { describe, expect, it } from "vitest";
import { pluginArgv } from "../verbs/argv";
import type { PluginCall } from "../verbs/call";
import { blockOf } from "./blockTree";
import {
  agentsWithAccess,
  opensToAgent,
  opensToAgents,
  parseContent,
  parseDetail,
  parseInstances,
  parseOverview,
  parsePage,
  toggledVerdict,
} from "./gallery";
import {
  annotateCall,
  gallerySourceOf,
  handMade,
  searchCall,
  storeCall,
  triageCall,
  wholeBank,
} from "./galleryArgv";
import {
  changesJson,
  parseProposals,
  proposalFor,
  proposedEntries,
  revisedChanges,
  stepParts,
  tallyOf,
} from "./galleryTriage";

const address = { family: "images", bank: "studio" };

function wireEntry(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    project: "enderbot",
    collection: "casino",
    name: `dice-${id}`,
    created_at: "2026-12-20T10:00:00Z",
    image: { hash: `hash-${id}`, format: "png", width: 64, height: 32, bytes: 900 },
    generation: { generator: "pixellab", options: { session: "casino-sprites" } },
    annotation: { status: "keep", rating: null, note: null, tags: ["casino"] },
    ...overrides,
  };
}

function wireProposal(values: Record<string, string>, operation = "triage") {
  return JSON.stringify([
    {
      id: "p1",
      operation,
      target: "studio",
      proposer: "casino-sprites",
      paths: { lot: "enderbot/casino" },
      values,
    },
  ]);
}

const pluginArgvOf = (call: PluginCall): string[] => pluginArgv(call.path, call.params, call.json);
const searchArgv = (...args: Parameters<typeof searchCall>) => pluginArgvOf(searchCall(...args));
const annotateArgv = (...args: Parameters<typeof annotateCall>) =>
  pluginArgvOf(annotateCall(...args));
const storeArgv = (...args: Parameters<typeof storeCall>) => pluginArgvOf(storeCall(...args));
const triageArgv = (...args: Parameters<typeof triageCall>) => pluginArgvOf(triageCall(...args));

describe("commands sent to the bank connector", () => {
  it("leaves every default filter out of a search", () => {
    expect(searchArgv(address, wholeBank, 100, "")).toEqual([
      "images",
      "search",
      "--bank=studio",
      "--order=newest",
      "--limit=100",
      "--json",
    ]);
  });

  it("asks for hand-made images by their source and never by generator", () => {
    const argv = searchArgv(
      address,
      { ...wholeBank, generator: handMade, rating: "3" },
      100,
      "1764583200000.7",
    );
    expect(argv).toEqual(expect.arrayContaining(["--source=hand-made", "--rating=3"]));
    expect(argv).toEqual(expect.arrayContaining(["--after=1764583200000.7"]));
    expect(argv).not.toContain("--generator");
  });

  it("sends a zero rating, which clears the stars", () => {
    expect(annotateArgv(address, "enderbot/casino", 7, { rating: 0 })).toEqual(
      expect.arrayContaining(["--lot=enderbot/casino", "--entry=7", "--rating=0"]),
    );
  });

  it("keeps a value that starts with dashes attached to its flag", () => {
    expect(storeArgv(address, "enderbot/casino", "--odd.png")).toContain("--file=--odd.png");
  });

  it("signs a triage with its agent and leaves out what is blank", () => {
    const signed = triageArgv(address, "enderbot/casino", "[]", "", "pixel");
    expect(signed).toEqual(expect.arrayContaining(["--author=pixel"]));
    expect(signed).not.toContain("--summary");
    expect(triageArgv(address, "enderbot/casino", "[]", "", "")).not.toContain("--author");
  });

  it.each([
    ["/tmp/casino/slot.v2.png", "slot.v2"],
    ["C:\\art\\coin.png", "coin"],
    ["/tmp/.hidden", ".hidden"],
  ])("names the image stored from %s after its file", (file, name) => {
    expect(storeArgv(address, "enderbot/casino", file)).toEqual(
      expect.arrayContaining([`--name=${name}`]),
    );
  });
});

describe("replies of the bank connector", () => {
  it("drops an entry without an id or an image and reads the rest", () => {
    const page = parsePage(
      JSON.stringify({
        entries: [wireEntry(1), { ...wireEntry(2), image: {} }, wireEntry(0)],
        total: 3,
        next: null,
      }),
    );
    expect(page?.entries.map((entry) => entry.id)).toEqual([1]);
    expect(page?.entries[0]).toMatchObject({
      session: "casino-sprites",
      verdict: "keep",
      rating: 0,
      seed: null,
    });
  });

  it("reads an unknown status as unreviewed", () => {
    const page = parsePage(
      JSON.stringify({ entries: [wireEntry(1, { annotation: { status: "later" } })] }),
    );
    expect(page?.entries[0]?.verdict).toBe("unreviewed");
  });

  it("skips the journal fields it does not know", () => {
    const detail = parseDetail(
      JSON.stringify({
        entry: wireEntry(1),
        journal: [
          { at: "a", actor: "alice", field: "status", before: "unreviewed", after: "keep" },
          { at: "b", actor: "alice", field: "colour", before: "", after: "red" },
        ],
        near: [wireEntry(2)],
      }),
    );
    expect(detail?.journal.map((row) => row.field)).toEqual(["status"]);
    expect(detail?.near.map((entry) => entry.id)).toEqual([2]);
  });

  it("reads which agents a bank opens to, their own access before the default one", () => {
    const [closed, open] =
      parseInstances(
        JSON.stringify([
          {
            name: "studio",
            kind: "imagebank",
            folders: [],
            default: "none",
            agents: { rin: "none", pixel: "write" },
          },
          {
            name: "shared",
            kind: "imagebank",
            folders: [],
            default: "read",
            agents: { rin: "none" },
          },
        ]),
      ) ?? [];
    if (closed === undefined || open === undefined) {
      throw new Error("both banks are listed");
    }
    expect(agentsWithAccess(closed)).toEqual(["pixel"]);
    expect([opensToAgent(closed, "pixel"), opensToAgent(closed, "other")]).toEqual([true, false]);
    expect([opensToAgent(open, "rin"), opensToAgent(open, "other")]).toEqual([false, true]);
    expect(opensToAgents(open)).toBe(true);
    expect(opensToAgents({ ...closed, access: new Map([["rin", false]]) })).toBe(false);
  });

  it("refuses what is not an overview, a page or a detail", () => {
    expect(parseOverview("not json")).toBeNull();
    expect(parseOverview("{}")).toBeNull();
    expect(parsePage("[]")).toBeNull();
    expect(parseDetail(JSON.stringify({ journal: [] }))).toBeNull();
  });

  it("shows only the image formats the bank stores", () => {
    expect(parseContent(JSON.stringify({ format: "png", data: "AAAA" }))).toBe(
      "data:image/png;base64,AAAA",
    );
    expect(parseContent(JSON.stringify({ format: "svg+xml", data: "AAAA" }))).toBeNull();
  });
});

describe("the verdict picked in the detail", () => {
  it("is undone by picking it again", () => {
    expect(toggledVerdict("keep", "keep")).toBe("unreviewed");
    expect(toggledVerdict("keep", "reject")).toBe("reject");
  });
});

describe("a proposed triage", () => {
  const changes = JSON.stringify([
    { id: 1, status: "keep", reason: "net", tags: ["casino", "dice"] },
    { id: 2, status: "reject", reason: "flou" },
    { id: 3, status: "unreviewed" },
    { id: "4", status: "keep" },
  ]);

  it("keeps only the changes that decide on an entry", () => {
    const [proposal] = parseProposals(wireProposal({ changes, steps: "broken" })) ?? [];
    expect(proposal).toMatchObject({
      bank: "studio",
      lot: "enderbot/casino",
      session: "casino-sprites",
    });
    expect(proposal?.changes.map((change) => change.id)).toEqual([1, 2]);
    expect(proposal?.steps).toEqual([]);
    expect(tallyOf(proposal?.changes ?? [])).toEqual({
      verdicts: { keep: 1, maybe: 0, reject: 1 },
      tags: 2,
    });
  });

  it("belongs to one bank and one lot", () => {
    const proposals = parseProposals(wireProposal({ changes })) ?? [];
    expect(proposalFor(proposals, "studio", "enderbot/casino")).toBe(proposals[0]);
    expect(proposalFor(proposals, "other", "enderbot/casino")).toBeNull();
    expect(proposalFor(proposals, "studio", "enderbot/bar")).toBeNull();
  });

  it("ignores the proposals of another operation and those that change nothing", () => {
    expect(parseProposals(wireProposal({ changes }, "annotate"))).toEqual([]);
    expect(parseProposals(wireProposal({ changes: "[]" }))).toEqual([]);
  });

  it("sends the operator's corrections in place of the proposed verdicts", () => {
    const [proposal] = parseProposals(wireProposal({ changes })) ?? [];
    const revised = revisedChanges(proposal?.changes ?? [], new Map([[2, "maybe" as const]]));
    expect(JSON.parse(changesJson(revised))).toEqual([
      { id: 1, status: "keep", reason: "net", tags: ["casino", "dice"] },
      { id: 2, status: "maybe", reason: "flou", tags: [] },
    ]);
  });

  it("shows no card for a change whose entry is not loaded", () => {
    const [proposal] = parseProposals(wireProposal({ changes })) ?? [];
    const page = parsePage(JSON.stringify({ entries: [wireEntry(2)] }));
    expect(
      proposedEntries(proposal?.changes ?? [], page?.entries ?? []).map(({ entry }) => entry.id),
    ).toEqual([2]);
  });

  it("splits the code spans of a step", () => {
    expect(stepParts("lit `bank_search` puis trie")).toEqual([
      { code: false, text: "lit " },
      { code: true, text: "bank_search" },
      { code: false, text: " puis trie" },
    ]);
  });
});

describe("the view a plugin declares", () => {
  const bind = { verb: ["pictures", "list"] };

  it("is a gallery of the bound family with its declared writes", () => {
    const root = blockOf({ type: "gallery", bind, writes: ["annotate"] });
    expect(gallerySourceOf(root)).toEqual({ family: "pictures", writes: ["annotate"] });
    expect(gallerySourceOf(blockOf({ type: "gallery", bind }))).toEqual({
      family: "pictures",
      writes: [],
    });
  });

  it("is no gallery without a family or with another block", () => {
    expect(gallerySourceOf(blockOf({ type: "gallery" }))).toBeNull();
    expect(gallerySourceOf(blockOf({ type: "list", bind }))).toBeNull();
    expect(gallerySourceOf(null)).toBeNull();
  });
});
