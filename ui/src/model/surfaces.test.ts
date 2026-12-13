import { describe, expect, it } from "vitest";
import { parseContributions } from "./contributions";
import {
  menuNodesOf,
  noticeCategoriesOf,
  paletteNavigationsOf,
  panelsOf,
  statusItemsOf,
  widgetsOf,
} from "./surfaces";

const translate = (kind: string, key: string) => `${kind}:${key}`;

const bundles = () =>
  parseContributions(
    JSON.stringify([
      {
        kind: "fixture",
        declaration: {
          views: [{ id: "fixture.board", title: "fixture.title", params: [], root: null }],
          palette: [
            { id: "open.board", label: "fixture.open", opens: "fixture.board" },
            { id: "run.only", label: "fixture.run", run: ["fixture", "run"] },
          ],
          status: [
            {
              id: "count",
              label: "fixture.count",
              bind: { verb: ["fixture", "count"] },
              opens: "fixture.board",
            },
            { id: "broken", label: "fixture.broken", bind: {} },
          ],
          notices: [{ id: "alert", label: "fixture.alert", tone: "warning" }],
          widgets: [
            {
              id: "summary",
              title: "fixture.summary",
              root: { type: "stat", bind: { verb: ["fixture", "count"] } },
            },
          ],
        },
        icons: {},
      },
    ]),
  ) ?? [];

describe("contributed surfaces", () => {
  it("keeps only palette entries that navigate to a view", () => {
    expect(paletteNavigationsOf(bundles(), translate)).toEqual([
      { key: "fixture/open.board", label: "fixture:fixture.open", view: "fixture.board" },
    ]);
  });

  it("keeps status items that bind a value, and routes the ones that open a view", () => {
    const items = statusItemsOf(bundles(), translate);
    expect(items.map((item) => item.key)).toEqual(["fixture/count"]);
    expect(items[0]?.label).toBe("fixture:fixture.count");
    expect(items[0]?.route).toEqual({ source: "plugin", view: "fixture.board", params: {} });
  });

  it("resolves widget titles and notice labels through the plugin translator", () => {
    expect(widgetsOf(bundles(), translate).map((widget) => widget.title)).toEqual([
      "fixture:fixture.summary",
    ]);
    expect(noticeCategoriesOf(bundles(), translate)).toEqual([
      { key: "fixture/alert", label: "fixture:fixture.alert", tone: "warning" },
    ]);
  });

  it("lists the panels and menu entries declared for one object only", () => {
    const withObjects =
      parseContributions(
        JSON.stringify([
          {
            kind: "fixture",
            declaration: {
              panels: [
                {
                  id: "usage",
                  title: "fixture.usage",
                  icon: "",
                  object: "session",
                  root: { type: "stat", bind: { verb: ["fixture", "usage"] } },
                },
                {
                  id: "quota",
                  title: "fixture.quota",
                  icon: "",
                  object: "account",
                  root: { type: "stat", bind: { verb: ["fixture", "quota"] } },
                },
              ],
              menus: [
                {
                  object: "session",
                  action: { id: "stop", label: "fixture.stop", run: ["fixture", "stop"] },
                },
                {
                  object: "approval",
                  action: { id: "allow", label: "fixture.allow", run: ["fixture", "allow"] },
                },
              ],
            },
            icons: {},
          },
        ]),
      ) ?? [];
    expect(panelsOf(withObjects, "session", translate).map((panel) => panel.key)).toEqual([
      "fixture/usage",
    ]);
    expect(panelsOf(withObjects, "session", translate)[0]?.title).toBe("fixture:fixture.usage");
    const nodes = menuNodesOf(withObjects, "session");
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.actions.map((action) => action.id)).toEqual(["stop"]);
  });

  it("places the approval and account panels and menus on their own objects", () => {
    const bundles =
      parseContributions(
        JSON.stringify([
          {
            kind: "fixture",
            declaration: {
              panels: [
                {
                  id: "quota",
                  title: "fixture.quota",
                  icon: "",
                  object: "account",
                  root: { type: "stat", bind: { verb: ["fixture", "quota"] } },
                },
                {
                  id: "risk",
                  title: "fixture.risk",
                  icon: "",
                  object: "approval",
                  root: { type: "stat", bind: { verb: ["fixture", "risk"] } },
                },
              ],
              menus: [
                {
                  object: "approval",
                  action: { id: "allow", label: "fixture.allow", run: ["fixture", "allow"] },
                },
                {
                  object: "account",
                  action: { id: "rotate", label: "fixture.rotate", run: ["fixture", "rotate"] },
                },
              ],
            },
            icons: {},
          },
        ]),
      ) ?? [];
    expect(panelsOf(bundles, "approval", translate).map((panel) => panel.key)).toEqual([
      "fixture/risk",
    ]);
    expect(panelsOf(bundles, "account", translate).map((panel) => panel.key)).toEqual([
      "fixture/quota",
    ]);
    expect(panelsOf(bundles, "instance", translate)).toEqual([]);
    expect(menuNodesOf(bundles, "approval")[0]?.actions.map((action) => action.id)).toEqual([
      "allow",
    ]);
    expect(menuNodesOf(bundles, "account")[0]?.actions.map((action) => action.id)).toEqual([
      "rotate",
    ]);
    expect(menuNodesOf(bundles, "instance")).toEqual([]);
  });
});
