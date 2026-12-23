import { describe, expect, it } from "vitest";
import {
  type BlockNode,
  blockCount,
  blockDepth,
  blockOf,
  fitsBlockLimits,
  isKnownBlockType,
  knownBlockTypes,
} from "./blockTree";

function stack(): BlockNode {
  const node = blockOf({ type: "stack" });
  if (node === null) {
    throw new Error("fixture");
  }
  return node;
}

function chain(depth: number): BlockNode {
  let node = stack();
  for (let level = 1; level < depth; level += 1) {
    node = { ...stack(), children: [node] };
  }
  return node;
}

function wide(count: number): BlockNode {
  return { ...stack(), children: Array.from({ length: count - 1 }, stack) };
}

describe("blockOf", () => {
  it("keeps a block of a type this client does not know, so it can ask for an update", () => {
    expect(blockOf({ type: "hologram" })?.type).toBe("hologram");
  });

  it("drops a block whose type is empty", () => {
    expect(blockOf({ type: "" })).toBeNull();
  });

  it("keeps the blocks of its children that have a type", () => {
    const node = blockOf({ type: "stack", children: [{ type: "card" }, { type: "" }] });
    expect(node?.children.map((child) => child.type)).toEqual(["card"]);
  });

  it("reads the binding with its verb, params, select and refresh", () => {
    const node = blockOf({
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
    expect(blockOf({ type: "list", bind: { verb: [], select: "/items" } })?.bind).toBeNull();
  });

  it("falls back to the default tone when the tone is not one of the five", () => {
    expect(blockOf({ type: "notice", tone: "rainbow" })?.tone).toBe("");
    expect(blockOf({ type: "notice", tone: "danger" })?.tone).toBe("danger");
  });

  it("drops a format that is not known and keeps the field", () => {
    const node = blockOf({ type: "fields", fields: [{ path: "/x", format: "sparkle" }] });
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
