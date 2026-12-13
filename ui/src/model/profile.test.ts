import { describe, expect, it } from "vitest";
import {
  canSaveLayout,
  defaultProfile,
  maxLayouts,
  readProfile,
  recallLayout,
  saveLayout,
  serializeProfile,
  withHidden,
  withIcon,
  withNoticeMuted,
  withShortcut,
  withTheme,
  withWidgetHidden,
} from "./profile";

describe("readProfile", () => {
  it("gives the default profile, writable, when the daemon holds none", () => {
    expect(readProfile("")).toEqual({ profile: defaultProfile, writable: true });
  });

  it("reads a version 1 profile", () => {
    const text = JSON.stringify({
      version: 1,
      theme: "light",
      rail: { order: ["a"], hidden: ["b"], icons: { a: "bot" } },
    });
    expect(readProfile(text)).toEqual({
      profile: {
        theme: "light",
        rail: { order: ["a"], hidden: ["b"], icons: { a: "bot" } },
        shortcuts: {},
        mutedNotices: [],
        widgets: { order: [], hidden: [] },
        layouts: [],
      },
      writable: true,
    });
  });

  it("gives the default profile and refuses to write over an unknown version", () => {
    const text = JSON.stringify({ version: 2, theme: "light" });
    expect(readProfile(text)).toEqual({ profile: defaultProfile, writable: false });
  });

  it("gives the default profile and refuses to write over an unreadable one", () => {
    expect(readProfile("{not json")).toEqual({ profile: defaultProfile, writable: false });
    expect(readProfile("[1,2]")).toEqual({ profile: defaultProfile, writable: false });
  });

  it.each([
    ["a theme outside the list", { theme: "neon", rail: { order: [], hidden: [], icons: {} } }],
    ["a missing rail", { theme: "dark" }],
    ["a rail that is not an object", { theme: "dark", rail: "native.fleet" }],
    [
      "an order that is not a list",
      { theme: "dark", rail: { order: "native.fleet", hidden: [], icons: {} } },
    ],
    [
      "a hidden list holding a value that is not a string",
      { theme: "dark", rail: { order: [], hidden: ["native.fleet", 7], icons: {} } },
    ],
    [
      "an icon that is not a string",
      { theme: "dark", rail: { order: [], hidden: [], icons: { "native.bot": 1 } } },
    ],
  ])("gives the default profile, read only, when a version 1 profile holds %s", (_, body) => {
    expect(readProfile(JSON.stringify({ version: 1, ...body }))).toEqual({
      profile: defaultProfile,
      writable: false,
    });
  });
});

describe("serializeProfile", () => {
  it("writes the version so the next read accepts it", () => {
    const profile = withHidden(withTheme(defaultProfile, "dark"), "native.fleet", true);
    expect(readProfile(serializeProfile(profile))).toEqual({ profile, writable: true });
  });
});

describe("profile updates", () => {
  it("hides an entry once and shows it again", () => {
    const hidden = withHidden(defaultProfile, "native.fleet", true);
    expect(withHidden(hidden, "native.fleet", true).rail.hidden).toEqual(["native.fleet"]);
    expect(withHidden(hidden, "native.fleet", false).rail.hidden).toEqual([]);
  });

  it("replaces the icon of one entry and removes it on null", () => {
    const replaced = withIcon(defaultProfile, "native.bot", "shield");
    expect(replaced.rail.icons).toEqual({ "native.bot": "shield" });
    expect(withIcon(replaced, "native.bot", null).rail.icons).toEqual({});
  });
});

describe("interface preferences", () => {
  it("reads and writes shortcuts, muted notices, widgets and layouts", () => {
    const text = serializeProfile({
      ...defaultProfile,
      shortcuts: { "action:toggleFocus": "Control+Shift+F", "plugin:x/y": "" },
      mutedNotices: ["fixture/alert"],
      widgets: { order: ["fixture/summary"], hidden: ["fixture/other"] },
      layouts: [
        {
          name: "Focus",
          rail: { order: ["a"], hidden: [] },
          widgets: { order: [], hidden: ["fixture/other"] },
        },
      ],
    });
    expect(readProfile(text)).toEqual({
      profile: {
        ...defaultProfile,
        shortcuts: { "action:toggleFocus": "Control+Shift+F", "plugin:x/y": "" },
        mutedNotices: ["fixture/alert"],
        widgets: { order: ["fixture/summary"], hidden: ["fixture/other"] },
        layouts: [
          {
            name: "Focus",
            rail: { order: ["a"], hidden: [] },
            widgets: { order: [], hidden: ["fixture/other"] },
          },
        ],
      },
      writable: true,
    });
  });

  it("refuses a profile whose shortcut is not canonical, so it stays read only", () => {
    const text = JSON.stringify({
      version: 1,
      theme: "system",
      rail: { order: [], hidden: [], icons: {} },
      shortcuts: { "action:toggleFocus": "shift+f" },
    });
    expect(readProfile(text)).toEqual({ profile: defaultProfile, writable: false });
  });

  it("refuses a profile with more layouts than allowed, or two layouts with one name", () => {
    const layout = {
      name: "A",
      rail: { order: [], hidden: [] },
      widgets: { order: [], hidden: [] },
    };
    const base = { version: 1, theme: "system", rail: { order: [], hidden: [], icons: {} } };
    expect(readProfile(JSON.stringify({ ...base, layouts: [layout, layout] })).writable).toBe(
      false,
    );
    const many = Array.from({ length: maxLayouts + 1 }, (_, index) => ({
      ...layout,
      name: `L${index}`,
    }));
    expect(readProfile(JSON.stringify({ ...base, layouts: many })).writable).toBe(false);
  });

  it("saves the current arrangement under a trimmed name and recalls it", () => {
    const arranged = {
      ...defaultProfile,
      rail: { order: ["b", "a"], hidden: ["a"], icons: {} },
      widgets: { order: ["w2"], hidden: [] },
    };
    const saved = saveLayout(arranged, "  Focus  ");
    expect(saved.layouts.map((layout) => layout.name)).toEqual(["Focus"]);
    const cleared = {
      ...saved,
      rail: { order: [], hidden: [], icons: {} },
      widgets: { order: [], hidden: [] },
    };
    const recalled = recallLayout(cleared, "Focus");
    expect(recalled.rail.order).toEqual(["b", "a"]);
    expect(recalled.widgets.order).toEqual(["w2"]);
  });

  it("refuses an empty layout name and a ninth layout", () => {
    expect(saveLayout(defaultProfile, "   ")).toBe(defaultProfile);
    expect(canSaveLayout(defaultProfile, "   ")).toBe(false);
    let profile = defaultProfile;
    for (let index = 0; index < maxLayouts; index += 1) {
      profile = saveLayout(profile, `L${index}`);
    }
    expect(profile.layouts).toHaveLength(maxLayouts);
    expect(saveLayout(profile, "extra")).toBe(profile);
  });

  it("sets shortcuts, muted notices and widget visibility without duplicates", () => {
    const shortcut = withShortcut(defaultProfile, "a", "Control+K");
    expect(withShortcut(shortcut, "a", null).shortcuts).toEqual({});
    const muted = withNoticeMuted(withNoticeMuted(defaultProfile, "k", true), "k", true);
    expect(muted.mutedNotices).toEqual(["k"]);
    expect(withNoticeMuted(muted, "k", false).mutedNotices).toEqual([]);
    const hidden = withWidgetHidden(withWidgetHidden(defaultProfile, "w", true), "w", false);
    expect(hidden.widgets.hidden).toEqual([]);
  });
});
