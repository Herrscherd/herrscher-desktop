import { describe, expect, it } from "vitest";
import { parseContributions } from "./contributions";

function bundle(overrides: Record<string, unknown> = {}) {
  return {
    kind: "fixture",
    declaration: {
      rail: [
        {
          id: "fixture.board",
          label: "fixture.board.label",
          icon: "bot",
          order: 2,
          opens: "fixture.board.view",
        },
      ],
      views: [{ id: "fixture.board.view", title: "fixture.board.title", params: ["row"] }],
      settings: [{ id: "fixture.setup", title: "fixture.setup.title", order: 1 }],
    },
    icons: { "board.svg": "<svg/>" },
    ...overrides,
  };
}

describe("parseContributions", () => {
  it("reads the rail, views and settings a plugin declares", () => {
    const [parsed] = parseContributions(JSON.stringify([bundle()])) ?? [];
    expect(parsed?.kind).toBe("fixture");
    expect(parsed?.declaration.rail).toEqual([
      {
        id: "fixture.board",
        label: "fixture.board.label",
        icon: "bot",
        order: 2,
        opens: "fixture.board.view",
      },
    ]);
    expect(parsed?.declaration.views).toEqual([
      { id: "fixture.board.view", title: "fixture.board.title", params: ["row"], root: null },
    ]);
    expect(parsed?.declaration.settings).toEqual([
      {
        id: "fixture.setup",
        title: "fixture.setup.title",
        icon: "",
        order: 1,
        settings: [],
        root: null,
      },
    ]);
  });

  it("keeps the block tree a view declares as its root", () => {
    const [parsed] =
      parseContributions(
        JSON.stringify([
          bundle({
            declaration: {
              rail: [],
              views: [
                {
                  id: "fixture.board.view",
                  title: "fixture.board.title",
                  params: [],
                  root: { type: "stack", children: [{ type: "notice", text: "hello" }] },
                },
              ],
              settings: [],
            },
          }),
        ]),
      ) ?? [];
    expect(parsed?.declaration.views[0]?.root).toMatchObject({
      type: "stack",
      children: [{ type: "notice", text: "hello" }],
    });
  });

  it("refuses a reply that is not a list", () => {
    expect(parseContributions('{"kind":"fixture"}')).toBeNull();
    expect(parseContributions("not json")).toBeNull();
  });

  it("drops a bundle without a kind and keeps the others", () => {
    const parsed = parseContributions(
      JSON.stringify([bundle({ kind: "" }), bundle({ kind: "other" })]),
    );
    expect(parsed?.map((item) => item.kind)).toEqual(["other"]);
  });

  it("drops a rail entry whose view is not declared by the same bundle", () => {
    const declared = bundle();
    const dangling = bundle({
      declaration: {
        ...declared.declaration,
        rail: [{ id: "fixture.lost", label: "x", opens: "fixture.missing" }],
      },
    });
    const [parsed] = parseContributions(JSON.stringify([dangling])) ?? [];
    expect(parsed?.declaration.rail).toEqual([]);
  });

  it("drops a malformed rail entry and keeps the valid ones", () => {
    const declared = bundle();
    const mixed = bundle({
      declaration: {
        ...declared.declaration,
        rail: [
          { id: 7, label: "broken", opens: "fixture.board.view" },
          declared.declaration.rail[0],
        ],
      },
    });
    const [parsed] = parseContributions(JSON.stringify([mixed])) ?? [];
    expect(parsed?.declaration.rail.map((entry) => entry.id)).toEqual(["fixture.board"]);
  });

  it("keeps only the SVG icons whose value is a string", () => {
    const [parsed] =
      parseContributions(
        JSON.stringify([bundle({ icons: { "a.svg": "<svg/>", "b.png": "x", "c.svg": 3 } })]),
      ) ?? [];
    expect(parsed?.icons).toEqual({ "a.svg": "<svg/>" });
  });
});
