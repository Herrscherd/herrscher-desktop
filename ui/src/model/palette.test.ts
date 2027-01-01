import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { builtinShortcutTargets } from "./commandShortcuts";
import type { DaemonVerb } from "./commands";
import type { GatewayCheck } from "./gateways";
import type { SessionBadge } from "./groups";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  type PaletteEntry,
  type PaletteSource,
  paletteQueryOf,
} from "./palette";
import type { AccountLimits } from "./providers";
import { buildSettings, type SettingsGroup, settingsRoute, type Text } from "./registry";
import type { Session, SessionUsage } from "./sessions";

const translate = translator("en");
const label = (text: Text) => (text.kind === null ? translate(text.key) : text.key);
const nativeSections = buildSettings([]).flatMap((group) => group.sections);

const overview: DaemonVerb = { path: ["session", "overview"], help: "", params: [], tool: false };
const accounts: DaemonVerb = {
  path: ["session", "accounts"],
  help: "",
  params: [{ name: "name", help: "", required: true, valueRequired: true, operand: false }],
  tool: false,
};

function session(overrides: Partial<Session> = {}): Session {
  return {
    name: "alpha",
    agent: "",
    project: "herrscher",
    status: "paused",
    worktree: "",
    host: "",
    branch: "",
    account: "",
    gateways: [],
    task: "",
    title: "",
    brief: "",
    parent: "",
    previousAgents: [],
    toolAccess: null,
    pullRequest: null,
    issue: null,
    usage: null,
    ...overrides,
  };
}

function account(overrides: Partial<AccountLimits> = {}): AccountLimits {
  return {
    vendor: "claude",
    account: "travail",
    plan: "Claude Team",
    status: "ready",
    limits: [],
    projectCount: 0,
    ...overrides,
  };
}

function entriesFor(
  sessions: Session[] = [],
  verbs: DaemonVerb[] = [],
  current: Session | null = null,
  accounts: AccountLimits[] = [],
  settings: SettingsGroup[] = buildSettings([]),
  view = "sessions",
  platform = "Linux x86_64",
  badgeOf: (session: Session) => SessionBadge = idleBadge,
) {
  return buildPaletteEntries({
    sessions,
    badgeOf,
    now: NOW,
    projects: [],
    current,
    accounts,
    verbs,
    translate,
    label,
    vendorName: (kind) => kind,
    settings,
    view,
    shortcuts: builtinShortcutTargets(platform, {}),
    gatewayChecks: [],
    gatewaySettings: new Map(),
  });
}

function entriesWith(current: Session | null, extra: Partial<PaletteSource>) {
  return buildPaletteEntries({
    sessions: [],
    badgeOf: idleBadge,
    now: NOW,
    projects: [],
    current,
    accounts: [],
    verbs: [],
    translate,
    label,
    vendorName: (kind) => kind,
    settings: buildSettings([]),
    view: "sessions",
    shortcuts: [],
    gatewayChecks: [],
    gatewaySettings: new Map(),
    ...extra,
  });
}

function gateway(name: string, displayName: string, state: GatewayCheck["state"]): GatewayCheck {
  return { name, displayName, state, account: "", detail: null };
}

function labelsFor(entries: PaletteEntry[], typed: string, actionsOnly = false) {
  return filterPaletteEntries(entries, paletteQueryOf(typed, actionsOnly)).map(
    (entry) => entry.label,
  );
}

const NOW = Date.parse("2026-12-16T12:00:00Z");
const idleBadge = (): SessionBadge => ({ kind: "idle", pausedReason: "" });

function badgeKind(kind: SessionBadge["kind"]): (session: Session) => SessionBadge {
  return () => ({ kind, pausedReason: "" });
}

function usageStartedAt(startedAt: number): SessionUsage {
  return {
    cost: 0,
    tokensIn: 0,
    tokensOut: 0,
    turns: 0,
    costCap: 0,
    tokenCap: 0,
    startedAt,
    pausedReason: "",
    toolCalls: 0,
    messages: 0,
    lastTurnMs: 0,
    lastReply: "",
  };
}

function entryNamed(entries: PaletteEntry[], label: string) {
  return entries.find((entry) => entry.label === label);
}

const claudeCurrent = session({ name: "alpha", agent: "claude", account: "perso" });

describe("buildPaletteEntries", () => {
  it("lists the app actions first, then sessions, settings and daemon verbs", () => {
    const groups = entriesFor([session()], [overview]).map((entry) => entry.group);
    expect(groups).toEqual([
      "actions",
      "actions",
      "actions",
      "sessions",
      ...nativeSections.map(() => "settings"),
      "commands",
    ]);
  });

  it("copies the command that attaches a terminal to the current session", () => {
    const entries = entriesFor([claudeCurrent], [], claudeCurrent);
    expect(entries[0]).toMatchObject({
      group: "current",
      label: "Copy the terminal command",
      command: { kind: "copy", text: "herrscher attach alpha" },
    });
    expect(entries.filter((entry) => entry.group === "current")).toHaveLength(1);
  });

  it("adds no current group without a session", () => {
    expect(entriesFor().some((entry) => entry.group === "current")).toBe(false);
  });

  it("labels each action with its translated copy", () => {
    const labels = entriesFor()
      .filter((entry) => entry.group === "actions")
      .map((entry) => entry.label);
    expect(labels).toEqual(["New session", "Reconnect", "Toggle panel"]);
  });

  it("offers focus mode only once a session is selected", () => {
    const actionsWithSession = entriesFor([claudeCurrent], [], claudeCurrent)
      .filter((entry) => entry.group === "actions")
      .map((entry) => entry.label);
    expect(actionsWithSession).toContain("Focus mode");
    const actionsWithoutSession = entriesFor([claudeCurrent], [], null)
      .filter((entry) => entry.group === "actions")
      .map((entry) => entry.label);
    expect(actionsWithoutSession).not.toContain("Focus mode");
  });

  it("shows the platform shortcut beside each action that has one", () => {
    const shortcuts = Object.fromEntries(
      entriesFor([claudeCurrent], [], claudeCurrent, [], buildSettings([]), "sessions", "MacIntel")
        .filter((entry) => entry.group === "actions")
        .map((entry) => [entry.label, entry.shortcut]),
    );
    expect(shortcuts).toEqual({
      "New session": null,
      Reconnect: null,
      "Focus mode": "Meta+.",
      "Toggle panel": null,
      "Open a surface": "Meta+Shift+O",
    });
  });

  it("hides focus mode outside the sessions view and keeps the panel toggle everywhere", () => {
    const labels = entriesFor([claudeCurrent], [], claudeCurrent, [], buildSettings([]), "fleet")
      .filter((entry) => entry.group === "actions")
      .map((entry) => entry.label);
    expect(labels).toEqual(["New session", "Reconnect", "Toggle panel"]);
  });

  it("adds no note to the actions", () => {
    expect(entriesFor().every((entry) => entry.note === null)).toBe(true);
  });

  it("labels a session with its title and selects it by its name", () => {
    expect(
      entriesFor([session({ title: "Inventaire du protocole client" })]).find(
        (entry) => entry.group === "sessions",
      ),
    ).toMatchObject({
      label: "Inventaire du protocole client",
      detail: "",
      command: { kind: "select", name: "alpha" },
    });
  });

  it("marks a session with its project initials and its status when running", () => {
    const [working] = entriesFor(
      [session({ name: "synchro", project: "roblox-studio", status: "running" })],
      [],
      null,
      [],
      buildSettings([]),
      "sessions",
      "Linux x86_64",
      badgeKind("working"),
    ).filter((entry) => entry.group === "sessions");
    expect(working).toMatchObject({
      mark: { kind: "project", monogram: "RS" },
      statusLabel: "Working",
      statusTone: "info",
    });
  });

  it("shows an approval the session waits for in warning colour", () => {
    const [waiting] = entriesFor(
      [session({ name: "synchro" })],
      [],
      null,
      [],
      buildSettings([]),
      "sessions",
      "Linux x86_64",
      badgeKind("awaiting"),
    ).filter((entry) => entry.group === "sessions");
    expect(waiting).toMatchObject({ statusLabel: "Approval", statusTone: "warn" });
  });

  it("shows no status for a session that is neither working nor waiting", () => {
    const [paused] = entriesFor([session({ status: "paused" })]).filter(
      (entry) => entry.group === "sessions",
    );
    expect(paused?.statusLabel).toBeNull();
  });

  it("says which gateway follows a session and how old it is", () => {
    const [followed] = entriesFor([
      session({
        name: "synchro",
        gateways: ["Telegram"],
        usage: usageStartedAt(NOW - 6 * 60_000),
      }),
    ]).filter((entry) => entry.group === "sessions");
    expect(followed).toMatchObject({ detail: "followed on Telegram, 6 min" });
  });

  it("names the gateways of a session that has no start instant", () => {
    const [followed] = entriesFor([session({ gateways: ["Telegram", "Discord"] })]).filter(
      (entry) => entry.group === "sessions",
    );
    expect(followed).toMatchObject({ detail: "followed on Telegram, Discord" });
  });

  it("shows no gateway detail for a session no gateway follows", () => {
    const [alone] = entriesFor([session({ usage: usageStartedAt(NOW - 60_000) })]).filter(
      (entry) => entry.group === "sessions",
    );
    expect(alone?.detail).toBe("");
  });

  it("runs a safe read verb directly", () => {
    expect(entryNamed(entriesFor([], [overview]), "session overview")?.command).toEqual({
      kind: "run",
      verb: overview,
    });
  });

  it("only shows the usage of a verb that is not safe to run blind", () => {
    const entry = entryNamed(entriesFor([], [accounts]), "session accounts");
    expect(entry).toMatchObject({
      label: "session accounts",
      detail: "session accounts --name <name>",
      command: { kind: "usage", verb: accounts },
    });
  });
});

describe("account entries", () => {
  it("offers each other account of the same vendor as the current session", () => {
    const entries = entriesFor([], [], claudeCurrent, [
      account({ account: "perso" }),
      account({ account: "travail", plan: "Claude Team", limits: [limit(18), limit(9)] }),
      account({ vendor: "codex", account: "codex-perso" }),
    ]).filter((entry) => entry.group === "accounts");
    expect(entries).toEqual([
      {
        key: "account:claude:travail",
        group: "accounts",
        label: "Continue with travail",
        detail: "Claude Team, 18% of quota",
        mark: { kind: "account", initial: "T", fill: "var(--title)" },
        statusLabel: null,
        note: "switches live",
        command: { kind: "account", session: "alpha", profile: "travail" },
      },
    ]);
  });

  it("reports the plan alone when the account has no limit reading", () => {
    const [entry] = entriesFor([], [], claudeCurrent, [account({ plan: "" })]).filter(
      (item) => item.group === "accounts",
    );
    expect(entry?.detail).toBe("claude");
  });

  it("shows no account group without a current session", () => {
    expect(entriesFor([], [], null, [account()]).some((entry) => entry.group === "accounts")).toBe(
      false,
    );
  });

  it("ignores an account without a name", () => {
    expect(
      entriesFor([], [], claudeCurrent, [account({ account: "" })]).some(
        (entry) => entry.group === "accounts",
      ),
    ).toBe(false);
  });

  it("places the account group after the current group and before the actions", () => {
    const groups = entriesFor([session()], [], claudeCurrent, [account()]).map(
      (entry) => entry.group,
    );
    expect(groups.slice(0, 2)).toEqual(["current", "accounts"]);
  });
});

describe("filterPaletteEntries", () => {
  const entries = entriesFor(
    [session({ name: "alpha" }), session({ name: "beta" })],
    [overview, accounts],
  );

  it("keeps the whole palette for an empty query", () => {
    expect(filterPaletteEntries(entries, paletteQueryOf("", false))).toEqual(entries);
  });

  it("narrows the palette to the entries that match", () => {
    expect(labelsFor(entries, "alpha")).toEqual(["alpha"]);
  });

  it("keeps the palette order between equally good matches", () => {
    const labels = labelsFor(entries, "session");
    expect(labels).toEqual(["New session", "session overview", "session accounts"]);
  });

  it("keeps each group together and puts the group of the closest match first", () => {
    const labels = labelsFor(entries, "acc");
    expect(labels).toEqual(["PC access", "Providers and accounts", "session accounts"]);
  });

  it("hides scattered letters once a word starts with the query", () => {
    expect(labelsFor(entries, "se")).toEqual([
      "New session",
      "MCP servers",
      "Secrets",
      "session overview",
      "session accounts",
    ]);
    expect(labelsFor(entries, "sov")).toEqual(["session overview"]);
  });

  it("keeps the whole block of the current session as soon as one of its entries matches", () => {
    const current = entriesWith(claudeCurrent, {
      accounts: [account()],
      gatewayChecks: [gateway("telegram", "Telegram", "ok")],
    });
    expect(labelsFor(current, "tele").slice(0, 4)).toEqual([
      "Follow on Telegram",
      "Transfer to Telegram",
      "Copy the terminal command",
      "Continue with travail",
    ]);
    expect(labelsFor(current, "mcp")).toEqual(["MCP servers"]);
  });

  it("finds a session through its title, which is its label", () => {
    const titled = entriesFor(
      [session({ name: "alpha" }), session({ name: "gamma", title: "Synchro du studio Roblox" })],
      [overview, accounts],
    );
    const labels = labelsFor(titled, "roblox");
    expect(labels).toEqual(["Synchro du studio Roblox"]);
  });

  it("returns nothing when no entry matches", () => {
    expect(labelsFor(entries, "zzz")).toEqual([]);
  });
});

describe("palette scopes", () => {
  const skill = {
    name: "learned/worktree-pr",
    label: "worktree-pr",
    owner: "",
    origin: "learned",
    description: "Open a pull request",
    state: "active",
    approved: true,
    lastSeen: null,
    path: "",
    scope: "",
    offered: true,
    sessions: null,
  };
  const issue = { number: 277, title: "Freeze the schema", branch: "feat/schema", tasks: null };
  const entries = entriesWith(claudeCurrent, {
    verbs: [overview],
    skills: [skill],
    issues: [issue],
  });

  it("keeps skills and issues out of the unprefixed list", () => {
    const groups = filterPaletteEntries(entries, paletteQueryOf("", false)).map(
      ({ group }) => group,
    );
    expect(groups).toContain("commands");
    expect(groups).not.toContain("skills");
    expect(groups).not.toContain("issues");
  });

  it.each([
    [">", ["session overview"]],
    [">over", ["session overview"]],
    ["/", ["worktree-pr"]],
    ["#277", ["Freeze the schema"]],
    ["#999", []],
  ])("limits %s to its own group", (typed, labels) => {
    expect(labelsFor(entries, typed)).toEqual(labels);
  });

  it("keeps only what acts on the app once limited to actions", () => {
    expect(labelsFor(entries, "", true)).toEqual([
      "Copy the terminal command",
      "New session",
      "Reconnect",
      "Focus mode",
      "Toggle panel",
      "Open a surface",
    ]);
  });

  it("drafts a session with the chosen skill", () => {
    expect(entryNamed(entries, "worktree-pr")?.command).toEqual({
      kind: "draft",
      form: { project: "herrscher", prompt: "/worktree-pr " },
    });
  });

  it("drafts a session on the branch of the chosen issue", () => {
    expect(entryNamed(entries, "Freeze the schema")?.command).toEqual({
      kind: "draft",
      form: {
        project: "herrscher",
        prompt: "#277 Freeze the schema",
        branch: { name: "feat/schema", origin: "issue" },
      },
    });
  });
});

describe("gateways in the palette", () => {
  const checks = [
    gateway("discord", "Discord #protocole", "ok"),
    gateway("telegram", "Telegram @herrscher_bot", "ok"),
    gateway("slack", "Slack", "off"),
  ];
  const followed = session({
    gateways: ["discord"],
    follows: [{ gateway: "telegram", place: "", threadCreatedAt: null, level: "agreements" }],
  });

  it("offers to follow or transfer on ready gateways that do not follow the session yet", () => {
    const entries = entriesWith(followed, { gatewayChecks: checks }).filter(
      ({ command }) => command.kind === "follow",
    );
    expect(entries.map((entry) => [entry.label, entry.detail])).toEqual([
      ["Follow on Telegram", "@herrscher_bot, approvals and ends of turn"],
      ["Transfer to Telegram", "the app becomes read-only"],
    ]);
    expect(entries.map(({ command }) => command)).toMatchObject([
      { session: "alpha", mode: "mirror", row: { name: "telegram" } },
      { session: "alpha", mode: "transfer", row: { name: "telegram" } },
    ]);
  });

  it("names the display surface of the gateway that follows a session", () => {
    const entries = entriesWith(null, { sessions: [followed], gatewayChecks: checks });
    expect(entries.find(({ group }) => group === "sessions")?.detail).toBe("followed on Discord");
  });

  it("opens the gateway settings with the labels of the settings of each gateway", () => {
    const entries = entriesWith(null, {
      gatewayChecks: checks,
      gatewaySettings: new Map([["telegram", ["allowed chats", "token"]]]),
    });
    expect(entryNamed(entries, "Gateways, Telegram")).toMatchObject({
      detail: "allowed chats, token",
      command: { kind: "settings", section: "passerelles" },
    });
  });
});

describe("settings group", () => {
  const settingsEntries = () =>
    entriesFor([session()], [overview]).filter((entry) => entry.group === "settings");

  it("lists one entry per section of the settings registry, in the sidebar order", () => {
    expect(settingsEntries().map((entry) => entry.command)).toEqual(
      nativeSections.map((section) => ({ kind: "settings", section: section.id })),
    );
  });

  it("offers the appearance and components sections", () => {
    expect(settingsEntries().map((entry) => entry.label)).toEqual(
      expect.arrayContaining(["Appearance", "hx components"]),
    );
  });

  it("offers the pages that plugins add to the settings", () => {
    const plugin: SettingsGroup = {
      key: "settings.group.plugins",
      sections: [
        {
          id: "fixture.setup",
          text: { kind: "fixture", key: "setup" },
          route: settingsRoute("fixture.setup"),
        },
      ],
    };
    const entries = entriesFor([], [], null, [], [...buildSettings([]), plugin]).filter(
      (entry) => entry.group === "settings",
    );
    expect(entries.at(-1)).toMatchObject({
      label: "setup",
      command: { kind: "settings", section: "fixture.setup" },
    });
  });

  it("names each entry with the section label and no invented subtitle", () => {
    const mcp = settingsEntries().find(
      (entry) => entry.command.kind === "settings" && entry.command.section === "mcp",
    );
    expect(mcp).toMatchObject({
      label: "MCP servers",
      detail: "",
      mark: { kind: "section", section: "mcp" },
      note: null,
    });
  });

  it("is found by a query on its section name", () => {
    const labels = labelsFor(settingsEntries(), "mcp");
    expect(labels).toEqual(["MCP servers"]);
  });
});

describe("saved layouts in the palette", () => {
  it("offers one entry per saved layout that recalls it", () => {
    const entries = buildPaletteEntries({
      sessions: [],
      projects: [],
      current: null,
      accounts: [],
      verbs: [],
      translate,
      label,
      vendorName: (kind) => kind,
      settings: [],
      view: "sessions",
      badgeOf: idleBadge,
      now: NOW,
      shortcuts: builtinShortcutTargets("Linux", {}),
      layouts: ["Focus", "Review"],
      gatewayChecks: [],
      gatewaySettings: new Map(),
    }).filter((entry) => entry.command.kind === "layout");
    expect(entries.map((entry) => entry.label)).toEqual(["Focus", "Review"]);
    expect(entries[1]?.command).toEqual({ kind: "layout", name: "Review" });
  });
});

function limit(usedPercent: number): AccountLimits["limits"][number] {
  return { window: "weekly", scope: "", usedPercent, resetsAt: "" };
}
