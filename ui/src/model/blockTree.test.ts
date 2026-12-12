import { describe, expect, it } from "vitest";
import {
  type BlockNode,
  blockCount,
  blockDepth,
  fitsBlockLimits,
  isKnownBlockType,
  knownBlockTypes,
  parseBlock,
} from "./blockTree";

function chain(depth: number): BlockNode {
  const leaf = parseBlock({ type: "stack" });
  if (leaf === null) {
    throw new Error("fixture");
  }
  let node = leaf;
  for (let level = 1; level < depth; level += 1) {
    node = { ...leaf, children: [node] };
  }
  return node;
}

function wide(count: number): BlockNode {
  const leaf = parseBlock({ type: "stack" });
  if (leaf === null) {
    throw new Error("fixture");
  }
  return { ...leaf, children: Array.from({ length: count - 1 }, () => leaf) };
}

describe("parseBlock", () => {
  it("keeps a block of a type this client does not know, so it can ask for an update", () => {
    expect(parseBlock({ type: "hologram" })?.type).toBe("hologram");
  });

  it("refuses a block without a type", () => {
    expect(parseBlock({ title: "x" })).toBeNull();
    expect(parseBlock("stack")).toBeNull();
  });

  it("drops a child that is not a block and keeps the others", () => {
    const node = parseBlock({ type: "stack", children: [7, { type: "card" }, { title: "x" }] });
    expect(node?.children.map((child) => child.type)).toEqual(["card"]);
  });

  it("reads the binding with its verb, params, select and refresh", () => {
    const node = parseBlock({
      type: "list",
      bind: {
        verb: ["sessions", "list"],
        params: { status: "$view.status", limit: "10" },
        select: "/items",
        refresh: { everySeconds: 30, onEvents: ["session.changed"] },
      },
    });
    expect(node?.bind).toEqual({
      verb: ["sessions", "list"],
      params: { status: "$view.status", limit: "10" },
      select: "/items",
      everySeconds: 30,
      onEvents: ["session.changed"],
    });
  });

  it("drops a binding without a verb", () => {
    expect(parseBlock({ type: "list", bind: { select: "/items" } })?.bind).toBeNull();
  });

  it("falls back to the default tone when the tone is not one of the five", () => {
    expect(parseBlock({ type: "notice", tone: "rainbow" })?.tone).toBe("");
    expect(parseBlock({ type: "notice", tone: "danger" })?.tone).toBe("danger");
  });

  it("drops a format that is not known and keeps the field", () => {
    const node = parseBlock({ type: "fields", fields: [{ path: "/x", format: "sparkle" }] });
    expect(node?.fields).toEqual([{ label: "", path: "/x", format: "" }]);
  });
});

describe("block limits", () => {
  it("counts the root as the first level of depth", () => {
    expect(blockDepth(chain(3))).toBe(3);
  });

  it("accepts a screen eight blocks deep", () => {
    expect(fitsBlockLimits(chain(8))).toBe(true);
  });

  it("refuses a screen nine blocks deep", () => {
    expect(fitsBlockLimits(chain(9))).toBe(false);
  });

  it("accepts a screen of 1024 blocks", () => {
    expect(blockCount(wide(1024))).toBe(1024);
    expect(fitsBlockLimits(wide(1024))).toBe(true);
  });

  it("refuses a screen of 1025 blocks", () => {
    expect(fitsBlockLimits(wide(1025))).toBe(false);
  });
});

describe("known block types", () => {
  it("recognises each type of the contract", () => {
    for (const type of knownBlockTypes) {
      expect(isKnownBlockType(type)).toBe(true);
    }
    expect(knownBlockTypes).toHaveLength(18);
  });

  it("does not recognise a type of a newer contract", () => {
    expect(isKnownBlockType("hologram")).toBe(false);
  });
});
