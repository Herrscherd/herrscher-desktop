import { describe, expect, it } from "vitest";
import { parseContributions } from "./contributions";
import { noticeCategoriesOf, paletteNavigationsOf, statusItemsOf, widgetsOf } from "./surfaces";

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
});
