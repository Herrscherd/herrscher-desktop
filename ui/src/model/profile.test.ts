import { describe, expect, it } from "vitest";
import {
  canSaveLayout,
  defaultProfile,
  deleteLayout,
  fitsProfile,
  isLayoutName,
  maxLayoutName,
  maxLayouts,
  maxProfileBytes,
  maxProfileEntries,
  maxProfileText,
  profileStatusOf,
  readProfile,
  recallLayout,
  saveLayout,
  serializeProfile,
  withHidden,
  withIcon,
  withNoticeMuted,
  withQuietHours,
  withShortcut,
  withTheme,
  withTurnsOnlyWhenAway,
  withWidgetHidden,
} from "./profile";
import { absentRevision } from "./profileSync";
import { maxPluginSvgLength } from "./svgPlain";

const readOnly = (issue: "corrupt" | "future" | "tooLarge") => ({
  profile: defaultProfile,
  writable: false,
  issue,
  ignoredShortcuts: [],
});

describe("readProfile", () => {
  it("gives the default profile, writable, when the daemon holds none", () => {
    expect(readProfile("")).toEqual({
      profile: defaultProfile,
      writable: true,
      issue: null,
      ignoredShortcuts: [],
    });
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
        appearance: { density: "comfortable", accent: "indigo" },
        rail: { order: ["a"], hidden: ["b"], icons: { a: "bot" } },
        shortcuts: {},
        mutedNotices: [],
        turnsOnlyWhenAway: true,
        quietHours: false,
        widgets: { order: [], hidden: [] },
        layouts: [],
      },
      writable: true,
      issue: null,
      ignoredShortcuts: [],
    });
  });

  it("reads the appearance and refuses values outside its choices", () => {
    const rail = { order: [], hidden: [], icons: {} };
    const good = JSON.stringify({
      version: 1,
      theme: "dark",
      rail,
      appearance: { density: "compact", accent: "teal" },
    });
    expect(readProfile(good).profile.appearance).toEqual({ density: "compact", accent: "teal" });
    const bad = JSON.stringify({
      version: 1,
      theme: "dark",
      rail,
      appearance: { density: "huge", accent: "teal" },
    });
    expect(readProfile(bad)).toEqual(readOnly("corrupt"));
  });

  it("reports a future version as read only and never reads its content", () => {
    const text = JSON.stringify({ version: 2, theme: "light", rail: { order: [] } });
    expect(readProfile(text)).toEqual(readOnly("future"));
  });

  it("reports an unreadable profile as corrupt and read only", () => {
    expect(readProfile("{not json")).toEqual(readOnly("corrupt"));
    expect(readProfile("[1,2]")).toEqual(readOnly("corrupt"));
    expect(readProfile(JSON.stringify({ theme: "dark" }))).toEqual(readOnly("corrupt"));
  });

  it("reports a profile over the daemon limit as too large and read only", () => {
    const padding = "x".repeat(maxProfileBytes);
    const text = JSON.stringify({
      version: 1,
      theme: "dark",
      rail: { order: [], hidden: [], icons: {} },
      padding,
    });
    expect(readProfile(text)).toEqual(readOnly("tooLarge"));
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
  ])("reports a version 1 profile holding %s as corrupt and read only", (_, body) => {
    expect(readProfile(JSON.stringify({ version: 1, ...body }))).toEqual(readOnly("corrupt"));
  });

  it("refuses an identifier or a shortcut longer than the text bound", () => {
    const longId = "a".repeat(maxProfileText + 1);
    const rail = { order: [], hidden: [], icons: {} };
    const text = JSON.stringify({
      version: 1,
      theme: "dark",
      rail,
      shortcuts: { [longId]: "Control+J" },
    });
    expect(readProfile(text)).toEqual(readOnly("corrupt"));
  });

  it("accepts exactly the shortcut cap and refuses one entry more", () => {
    const rail = { order: [], hidden: [], icons: {} };
    const shortcuts = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, index) => [`cmd.${index}`, ""]));
    const atCap = JSON.stringify({
      version: 1,
      theme: "dark",
      rail,
      shortcuts: shortcuts(maxProfileEntries),
    });
    const overCap = JSON.stringify({
      version: 1,
      theme: "dark",
      rail,
      shortcuts: shortcuts(maxProfileEntries + 1),
    });
    expect(readProfile(atCap).writable).toBe(true);
    expect(readProfile(overCap)).toEqual(readOnly("corrupt"));
  });
});

describe("fitsProfile", () => {
  it("accepts the default profile and refuses one serialized over the limit", () => {
    expect(fitsProfile(defaultProfile)).toBe(true);
    const long = "x".repeat(maxProfileText);
    const order = Array.from({ length: maxProfileEntries }, (_, index) =>
      `${index}${long}`.slice(0, maxProfileText),
    );
    const layouts = Array.from({ length: maxLayouts }, (_, index) => ({
      name: `layout ${index}`,
      rail: { order, hidden: order },
      widgets: { order, hidden: order },
    }));
    expect(fitsProfile({ ...defaultProfile, layouts })).toBe(false);
  });
});

describe("serializeProfile", () => {
  it("writes the version so the next read accepts it", () => {
    const profile = withHidden(withTheme(defaultProfile, "dark"), "native.fleet", true);
    expect(readProfile(serializeProfile(profile))).toEqual({
      profile,
      writable: true,
      issue: null,
      ignoredShortcuts: [],
    });
  });
});

describe("zoom stays out of the profile", () => {
  it("writes exactly the profile's own keys, with no zoom level", () => {
    expect(Object.keys(JSON.parse(serializeProfile(defaultProfile))).sort()).toEqual([
      "appearance",
      "layouts",
      "mutedNotices",
      "quietHours",
      "rail",
      "shortcuts",
      "theme",
      "turnsOnlyWhenAway",
      "version",
      "widgets",
    ]);
  });
});

describe("turns only when away", () => {
  it("is on by default and survives a round trip with the setting off", () => {
    expect(defaultProfile.turnsOnlyWhenAway).toBe(true);
    const off = withTurnsOnlyWhenAway(defaultProfile, false);
    expect(readProfile(serializeProfile(off)).profile.turnsOnlyWhenAway).toBe(false);
    expect(
      readProfile(serializeProfile(withTurnsOnlyWhenAway(off, true))).profile.turnsOnlyWhenAway,
    ).toBe(true);
  });
});

describe("do not disturb", () => {
  it("is off by default and survives a round trip with the setting on", () => {
    expect(defaultProfile.quietHours).toBe(false);
    const on = withQuietHours(defaultProfile, true);
    expect(readProfile(serializeProfile(on)).profile.quietHours).toBe(true);
    expect(readProfile(serializeProfile(withQuietHours(on, false))).profile.quietHours).toBe(false);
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
      issue: null,
      ignoredShortcuts: [],
    });
  });

  it("ignores a saved shortcut that is no longer valid and keeps the rest of the profile", () => {
    const text = JSON.stringify({
      version: 1,
      theme: "dark",
      rail: { order: ["a"], hidden: [], icons: {} },
      shortcuts: { palette: "Control+K", zoomIn: "Control+Shift+=" },
      layouts: [
        {
          name: "Focus",
          rail: { order: [], hidden: [] },
          widgets: { order: [], hidden: [] },
        },
      ],
    });
    const read = readProfile(text);
    expect(read.writable).toBe(true);
    expect(read.issue).toBeNull();
    expect(read.ignoredShortcuts).toEqual(["zoomIn"]);
    expect(read.profile.shortcuts).toEqual({ palette: "Control+K" });
    expect(read.profile.theme).toBe("dark");
    expect(read.profile.rail.order).toEqual(["a"]);
    expect(read.profile.layouts.map((layout) => layout.name)).toEqual(["Focus"]);
  });

  it("keeps a profile whose shortcut is not text as corrupt, so it stays read only", () => {
    const text = JSON.stringify({
      version: 1,
      theme: "system",
      rail: { order: [], hidden: [], icons: {} },
      shortcuts: { palette: 3 },
    });
    expect(readProfile(text)).toEqual(readOnly("corrupt"));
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

describe("layouts at the cap", () => {
  const full = () => {
    let profile = defaultProfile;
    for (let index = 0; index < maxLayouts; index += 1) {
      profile = saveLayout(profile, `layout ${index}`);
    }
    return profile;
  };

  it("replaces an existing layout by name even when the cap is reached", () => {
    const profile = full();
    expect(canSaveLayout(profile, "layout 3")).toBe(true);
    const replaced = saveLayout(withHidden(profile, "native.fleet", true), "layout 3");
    expect(replaced.layouts).toHaveLength(maxLayouts);
    expect(replaced.layouts[3]?.rail.hidden).toEqual(["native.fleet"]);
  });

  it("refuses a new name at the cap", () => {
    const profile = full();
    expect(canSaveLayout(profile, "one more")).toBe(false);
    expect(saveLayout(profile, "one more")).toBe(profile);
  });

  it("deletes a layout and frees a slot for a new name", () => {
    const deleted = deleteLayout(full(), "layout 0");
    expect(deleted.layouts.map((item) => item.name)).not.toContain("layout 0");
    expect(canSaveLayout(deleted, "one more")).toBe(true);
  });

  it("recalls a layout by name and leaves the profile alone for an unknown one", () => {
    const profile = saveLayout(withHidden(defaultProfile, "native.fleet", true), "Focus");
    const cleared = withHidden(profile, "native.fleet", false);
    expect(recallLayout(cleared, "Focus").rail.hidden).toEqual(["native.fleet"]);
    expect(recallLayout(cleared, "missing")).toBe(cleared);
  });
});

describe("rail icons", () => {
  const svgOf = (length: number) => `<svg>${"a".repeat(length - 11)}</svg>`;
  const textWith = (svg: string) =>
    JSON.stringify({
      version: 1,
      theme: "dark",
      rail: { order: [], hidden: [], icons: { "plugin.x": svg } },
    });

  it("keeps a user svg up to the plugin icon size", () => {
    const svg = svgOf(maxPluginSvgLength);
    expect(readProfile(textWith(svg)).profile.rail.icons["plugin.x"]).toBe(svg);
  });

  it("reads a profile whose icon is over the plugin icon size as corrupt", () => {
    expect(readProfile(textWith(svgOf(maxPluginSvgLength + 1)))).toEqual(readOnly("corrupt"));
  });

  it("reads a hidden list of exactly the entry cap and reports one more as corrupt", () => {
    const hidden = (count: number) => Array.from({ length: count }, (_, index) => `entry.${index}`);
    const textOf = (count: number) =>
      JSON.stringify({
        version: 1,
        theme: "dark",
        rail: { order: [], hidden: hidden(count), icons: {} },
      });
    expect(readProfile(textOf(maxProfileEntries)).profile.rail.hidden).toHaveLength(
      maxProfileEntries,
    );
    expect(readProfile(textOf(maxProfileEntries + 1))).toEqual(readOnly("corrupt"));
  });

  it("reads an icon map of exactly the entry cap and reports one more as corrupt", () => {
    const icons = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, index) => [`plugin.${index}`, "bot"]));
    const textOf = (count: number) =>
      JSON.stringify({
        version: 1,
        theme: "dark",
        rail: { order: [], hidden: [], icons: icons(count) },
      });
    expect(Object.keys(readProfile(textOf(maxProfileEntries)).profile.rail.icons)).toHaveLength(
      maxProfileEntries,
    );
    expect(readProfile(textOf(maxProfileEntries + 1))).toEqual(readOnly("corrupt"));
  });

  it("accepts a layout name up to the length bound and refuses one character more", () => {
    expect(isLayoutName("x".repeat(maxLayoutName))).toBe(true);
    expect(isLayoutName("x".repeat(maxLayoutName + 1))).toBe(false);
  });
});

describe("profileStatusOf", () => {
  it("never reports a profile writable while its read is pending or has failed", () => {
    expect(profileStatusOf({ kind: "pending" })).toBe("loading");
    expect(profileStatusOf({ kind: "failed" })).toBe("unreadable");
  });

  it("reports a read profile writable only when the daemon allows writes", () => {
    expect(profileStatusOf({ kind: "read", writable: true, revision: absentRevision })).toBe(
      "writable",
    );
    expect(profileStatusOf({ kind: "read", writable: false, revision: null })).toBe("readonly");
    expect(profileStatusOf({ kind: "read", writable: false, revision: absentRevision })).toBe(
      "readonly",
    );
  });

  it("never reports a writable profile without a known revision, since a write could not be guarded", () => {
    expect(profileStatusOf({ kind: "read", writable: true, revision: null })).toBe("unreadable");
  });
});
