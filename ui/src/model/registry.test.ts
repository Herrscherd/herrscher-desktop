import { describe, expect, it } from "vitest";
import { blockOf } from "./blockTree";
import type { UIBundle } from "./contributions";
import { neutralIcon, resolveIcon } from "./icons";
import { defaultProfile, type UIProfile, withHidden, withIcon } from "./profile";
import {
  buildRail,
  buildSettings,
  gatewaySettingsOf,
  isNativeSettingId,
  railRouteOf,
  reviewRoute,
  sameScreen,
  sessionsRoute,
  settingsRoute,
  settingsScreenOf,
  shownRail,
  subagentsModeOf,
  subagentsRoute,
  viewScreenOf,
  viewTextOf,
} from "./registry";

const fixture: UIBundle = {
  kind: "fixture",
  declaration: {
    palette: [],
    panels: [],
    menus: [],
    status: [],
    notices: [],
    widgets: [],
    rail: [
      { id: "fixture.late", label: "late", icon: "", order: 9, opens: "fixture.view" },
      { id: "fixture.early", label: "early", icon: "board.svg", order: 1, opens: "fixture.view" },
    ],
    views: [{ id: "fixture.view", title: "view", params: [], root: null }],
    settings: [
      { id: "fixture.setup", title: "setup", icon: "", order: 3, settings: [], root: null },
    ],
  },
  icons: { "board.svg": "<svg></svg>" },
};

function profile(overrides: Partial<UIProfile["rail"]>): UIProfile {
  return { ...defaultProfile, rail: { ...defaultProfile.rail, ...overrides } };
}

function ids(entries: { id: string }[]): string[] {
  return entries.map((entry) => entry.id);
}

function shown(profile: UIProfile, bundles: UIBundle[] = []) {
  return ids(shownRail(buildRail(bundles, profile)));
}

describe("buildRail", () => {
  it("lists the native screens, with the footer entries last", () => {
    const rail = buildRail([], defaultProfile);
    expect(ids(rail)).toEqual([
      "native.sessions",
      "native.review",
      "native.fleet",
      "native.agents",
      "native.firstRun",
      "native.settings",
    ]);
  });

  it("places plugin entries after the native screens, by their declared order", () => {
    const rail = buildRail([fixture], defaultProfile);
    expect(ids(rail).slice(4, 6)).toEqual(["fixture.early", "fixture.late"]);
  });

  it("opens a plugin entry on the view it names", () => {
    const entry = buildRail([fixture], defaultProfile).find((item) => item.id === "fixture.early");
    expect(entry?.route).toEqual({ source: "plugin", view: "fixture.view", params: {} });
    expect(entry?.text).toEqual({ kind: "fixture", key: "early" });
  });

  it("keeps a hidden entry in the list it can be shown from, and leaves it out of the rail", () => {
    const hidden = withHidden(defaultProfile, "native.fleet", true);
    expect(buildRail([], hidden).find((entry) => entry.id === "native.fleet")?.hidden).toBe(true);
    expect(shown(hidden)).not.toContain("native.fleet");
  });

  it("never hides the sessions screen or the settings screen", () => {
    const hidden = withHidden(
      withHidden(defaultProfile, "native.sessions", true),
      "native.settings",
      true,
    );
    expect(shown(hidden)).toEqual(expect.arrayContaining(["native.sessions", "native.settings"]));
  });

  it("applies the order the profile gives, and keeps the others after it", () => {
    const reordered = profile({ order: ["native.agents", "native.review"] });
    expect(ids(buildRail([], reordered)).slice(0, 3)).toEqual([
      "native.agents",
      "native.review",
      "native.sessions",
    ]);
  });

  it("replaces the icon of an entry from the profile, and falls back to a neutral icon for an unknown name", () => {
    const replaced = buildRail([], withIcon(defaultProfile, "native.fleet", "shield"));
    expect(replaced.find((item) => item.id === "native.fleet")?.icon).toEqual({
      kind: "native",
      name: "shield",
    });
    const unknown = buildRail([], withIcon(defaultProfile, "native.fleet", "no-such-icon"));
    expect(unknown.find((item) => item.id === "native.fleet")?.icon).toEqual({
      kind: "native",
      name: neutralIcon,
    });
  });

  it("shows a plugin icon file as its own SVG", () => {
    const entry = buildRail([fixture], defaultProfile).find((item) => item.id === "fixture.early");
    expect(entry?.icon).toEqual({ kind: "svg", svg: "<svg></svg>" });
  });

  it("takes an icon name that a plugin file does not declare as neutral", () => {
    const entry = buildRail([fixture], defaultProfile).find((item) => item.id === "fixture.late");
    expect(entry?.icon).toEqual({ kind: "native", name: neutralIcon });
  });
});

describe("viewTextOf", () => {
  it("gives the title of a plugin view under the plugin's kind", () => {
    expect(viewTextOf([fixture], "fixture.view")).toEqual({ kind: "fixture", key: "view" });
  });

  it("gives nothing for a view no plugin declares", () => {
    expect(viewTextOf([fixture], "fixture.missing")).toBeNull();
  });
});

describe("buildSettings", () => {
  it("groups the native sections and adds the plugin pages in their own group", () => {
    const groups = buildSettings([fixture]);
    expect(groups.map((group) => group.key)).toEqual([
      "settings.group.application",
      "settings.group.agents",
      "settings.group.execution",
      "settings.group.connections",
      "settings.group.sharing",
      "settings.group.administration",
      "settings.group.system",
      "settings.group.plugins",
    ]);
    expect(groups.at(-1)?.sections).toEqual([
      {
        id: "fixture.setup",
        text: { kind: "fixture", key: "setup" },
        route: settingsRoute("fixture.setup"),
      },
    ]);
  });

  it("adds no plugin group when no plugin declares a settings page", () => {
    expect(buildSettings([]).map((group) => group.key)).not.toContain("settings.group.plugins");
  });

  it("lists every native section once, in the sidebar order", () => {
    expect(
      buildSettings([]).flatMap((group) => group.sections.map((section) => section.id)),
    ).toEqual([
      "general",
      "notifications",
      "appearance",
      "conversation",
      "shortcuts",
      "agents",
      "providers",
      "models",
      "skills",
      "mcp",
      "memory",
      "components",
      "approvals",
      "hosts",
      "worktrees",
      "surfaces",
      "schedules",
      "passerelles",
      "bots",
      "editors",
      "forges",
      "drives",
      "mails",
      "secrets",
      "connections",
      "organisation",
      "project-sharing",
      "privacy",
      "plans",
      "pc-access",
      "super-admin",
      "daemon",
      "diagnostic",
      "storage",
      "about",
    ]);
  });
});

describe("isNativeSettingId", () => {
  it("recognises the native sections and refuses the plugin pages", () => {
    expect(isNativeSettingId("appearance")).toBe(true);
    expect(isNativeSettingId("super-admin")).toBe(true);
    expect(isNativeSettingId("fixture.setup")).toBe(false);
  });
});

describe("sameScreen", () => {
  it("matches a screen whatever section of settings is open", () => {
    expect(sameScreen(settingsRoute("hosts"), settingsRoute("privacy"))).toBe(true);
    expect(sameScreen(settingsRoute("hosts"), sessionsRoute)).toBe(false);
  });
});

describe("railRouteOf", () => {
  it("lights Sessions while a thread of a session is open, and nothing else changes", () => {
    expect(railRouteOf(subagentsRoute("lead", "tui", "fil"))).toEqual(sessionsRoute);
    expect(railRouteOf(reviewRoute("changes"))).toEqual(sessionsRoute);
    expect(railRouteOf(reviewRoute("revue"))).toEqual(reviewRoute("revue"));
    expect(railRouteOf(settingsRoute("hosts"))).toEqual(settingsRoute("hosts"));
  });
});

describe("resolveIcon", () => {
  it("prefers a plugin file of that name over a native icon", () => {
    expect(resolveIcon("board.svg", { "board.svg": "<svg/>" })).toEqual({
      kind: "svg",
      svg: "<svg/>",
    });
  });

  it("gives a neutral icon when the name is neither a file nor a native icon", () => {
    expect(resolveIcon("board.svg", {})).toEqual({ kind: "native", name: neutralIcon });
  });
});

describe("screens a plugin declares", () => {
  const notice = blockOf({ type: "notice", text: "hello" });
  const withScreens: UIBundle = {
    kind: "fixture",
    declaration: {
      palette: [],
      panels: [],
      menus: [],
      status: [],
      notices: [],
      widgets: [],
      rail: [],
      views: [{ id: "fixture.view", title: "view", params: [], root: notice }],
      settings: [
        { id: "fixture.setup", title: "setup", icon: "", order: 1, settings: [], root: notice },
      ],
    },
    icons: {},
  };

  it("gives the block tree of a declared view under the kind of its plugin", () => {
    expect(viewScreenOf([withScreens], "fixture.view")).toEqual({ kind: "fixture", root: notice });
  });

  it("gives no screen for a view no plugin declares", () => {
    expect(viewScreenOf([withScreens], "fixture.absent")).toBeNull();
  });

  it("gives the block tree of a declared settings page under the kind of its plugin", () => {
    expect(settingsScreenOf([withScreens], "fixture.setup")).toEqual({
      kind: "fixture",
      root: notice,
      settings: [],
    });
  });

  it("gives the setting keys a settings page lists, in its order", () => {
    const listing = {
      ...withScreens,
      declaration: {
        ...withScreens.declaration,
        settings: [
          {
            id: "fixture.setup",
            title: "setup",
            icon: "",
            order: 3,
            settings: ["b", "a"],
            root: null,
          },
        ],
      },
    };
    expect(settingsScreenOf([listing], "fixture.setup")?.settings).toEqual(["b", "a"]);
  });

  it("gives no screen for a settings page no plugin declares", () => {
    expect(settingsScreenOf([withScreens], "fixture.absent")).toBeNull();
  });
});

describe("gatewaySettingsOf", () => {
  const discord: UIBundle = {
    ...fixture,
    kind: "discord",
    declaration: {
      ...fixture.declaration,
      settings: [
        { id: "config", title: "config", icon: "", order: 1, settings: ["token"], root: null },
      ],
    },
  };

  it("finds the settings of a gateway by its kind, whatever the page id", () => {
    const found = gatewaySettingsOf([fixture, discord], "discord");
    expect(found).toEqual({
      kind: "discord",
      root: null,
      settings: ["token"],
      route: settingsRoute("config"),
    });
  });

  it("finds nothing for a kind that declares no settings page", () => {
    expect(gatewaySettingsOf([fixture], "discord")).toBeNull();
    expect(
      gatewaySettingsOf(
        [{ ...discord, declaration: { ...discord.declaration, settings: [] } }],
        "discord",
      ),
    ).toBeNull();
  });
});

describe("subagentsModeOf", () => {
  it("keeps the two known modes", () => {
    expect(subagentsModeOf("fil")).toBe("fil");
    expect(subagentsModeOf("lignee")).toBe("lignee");
  });

  it("falls back to the salon for any other value", () => {
    expect(subagentsModeOf("salon")).toBe("salon");
    expect(subagentsModeOf("inconnu")).toBe("salon");
    expect(subagentsModeOf(undefined)).toBe("salon");
  });
});
