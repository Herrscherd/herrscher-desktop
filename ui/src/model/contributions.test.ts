import { describe, expect, it } from "vitest";
import { maxSurfaceItems, parseContributions } from "./contributions";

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
        description: "",
        icon: "bot",
        order: 2,
        opens: "fixture.board.view",
        badge: null,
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

  it("discards a bundle holding an entry of the wrong type and keeps the other bundles", () => {
    const declared = bundle();
    const malformed = bundle({
      kind: "broken",
      declaration: {
        ...declared.declaration,
        rail: [{ id: 7, label: "broken", opens: "fixture.board.view" }],
      },
    });
    const parsed = parseContributions(JSON.stringify([malformed, bundle({ kind: "fixture" })]));
    expect(parsed?.map((item) => item.kind)).toEqual(["fixture"]);
  });

  it("discards a bundle whose icon is not a string and keeps the other bundles", () => {
    const parsed = parseContributions(
      JSON.stringify([
        bundle({ icons: { "a.svg": "<svg/>", "c.svg": 3 } }),
        bundle({ kind: "other" }),
      ]),
    );
    expect(parsed?.map((item) => item.kind)).toEqual(["other"]);
  });

  it("keeps only the SVG icons among the icons of a bundle", () => {
    const [parsed] =
      parseContributions(
        JSON.stringify([bundle({ icons: { "a.svg": "<svg/>", "b.png": "x" } })]),
      ) ?? [];
    expect(parsed?.icons).toEqual({ "a.svg": "<svg/>" });
  });

  it("gives no tone to a notice category whose tone is not one of the five", () => {
    const [parsed] =
      parseContributions(
        JSON.stringify([
          bundle({
            declaration: {
              ...bundle().declaration,
              notices: [{ id: "fixture.news", label: "news", tone: "rainbow" }],
            },
          }),
        ]),
      ) ?? [];
    expect(parsed?.declaration.notices).toEqual([
      { id: "fixture.news", label: "news", icon: "", tone: "" },
    ]);
  });

  it("keeps at most maxSurfaceItems entries of a list", () => {
    const palette = Array.from({ length: maxSurfaceItems + 6 }, (_, index) => ({
      id: `fixture.act${index}`,
      label: "fixture.label",
      run: ["ping"],
    }));
    const [parsed] =
      parseContributions(
        JSON.stringify([bundle({ declaration: { ...bundle().declaration, palette } })]),
      ) ?? [];
    expect(parsed?.declaration.palette).toHaveLength(maxSurfaceItems);
  });

  it.each(["panels", "menus", "status", "notices", "widgets", "palette"])(
    "caps the %s list at maxSurfaceItems",
    (list) => {
      const entries = Array.from({ length: maxSurfaceItems + 6 }, (_, index) =>
        entryOf(list, index),
      );
      const [parsed] =
        parseContributions(
          JSON.stringify([bundle({ declaration: { ...bundle().declaration, [list]: entries } })]),
        ) ?? [];
      expect(parsed?.declaration[list as keyof typeof parsed.declaration]).toHaveLength(
        maxSurfaceItems,
      );
    },
  );

  it("drops a status item whose bind names no verb, and clears an opens that names no view", () => {
    const status = [
      { id: "fixture.bad", label: "bad", bind: { verb: [] } },
      {
        id: "fixture.ok",
        label: "ok",
        bind: { verb: ["fixture", "get"] },
        opens: "unknown.view",
      },
    ];
    const [parsed] =
      parseContributions(
        JSON.stringify([bundle({ declaration: { ...bundle().declaration, status } })]),
      ) ?? [];
    expect(parsed?.declaration.status.map((item) => item.id)).toEqual(["fixture.ok"]);
    expect(parsed?.declaration.status[0]?.opens).toBe("");
  });

  it("reads panels and menu items for a declared object and drops unknown objects", () => {
    const declaration = {
      ...bundle().declaration,
      panels: [
        {
          id: "fixture.panel",
          title: "panel",
          object: "session",
          root: { type: "empty", empty: "x" },
        },
        { id: "fixture.other", title: "other", object: "planet", root: { type: "empty" } },
      ],
      menus: [
        {
          object: "approval",
          action: { id: "fixture.approve", label: "approve", run: ["approve"] },
        },
        { object: "nowhere", action: { id: "fixture.none", label: "none", run: ["x"] } },
      ],
    };
    const [parsed] = parseContributions(JSON.stringify([bundle({ declaration })])) ?? [];
    expect(parsed?.declaration.panels.map((panel) => [panel.id, panel.object])).toEqual([
      ["fixture.panel", "session"],
    ]);
    expect(parsed?.declaration.menus.map((item) => [item.object, item.action.id])).toEqual([
      ["approval", "fixture.approve"],
    ]);
  });
});

function entryOf(list: string, index: number): Record<string, unknown> {
  const root = { type: "stat", bind: { verb: ["fixture", "get"] } };
  const action = { id: `fixture.act${index}`, label: "fixture.label", run: ["ping"] };
  const entries: Record<string, Record<string, unknown>> = {
    panels: { id: `p${index}`, title: "fixture.title", object: "session", root },
    menus: { object: "session", action },
    status: { id: `s${index}`, label: "fixture.label", bind: { verb: ["fixture", "get"] } },
    notices: { id: `n${index}`, label: "fixture.label" },
    widgets: { id: `w${index}`, title: "fixture.title", root },
    palette: action,
  };
  return entries[list] ?? {};
}
