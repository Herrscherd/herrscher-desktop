import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { DaemonVerb } from "./commands";
import { terminalCommand } from "./follow";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  isPaletteShortcut,
  type PaletteEntry,
  type PalettePress,
  paletteKeyAction,
} from "./palette";
import type { AccountLimits } from "./providers";
import type { Session } from "./sessions";
import { settingsSections } from "./settings";

const translate = translator("en");

const overview: DaemonVerb = { path: ["session", "overview"], help: "", params: [], tool: false };
const accounts: DaemonVerb = {
  path: ["session", "accounts"],
  help: "",
  params: [{ name: "name", help: "", required: true, valueRequired: true }],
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
    parent: "",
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
    ...overrides,
  };
}

function entriesFor(
  sessions: Session[] = [],
  verbs: DaemonVerb[] = [],
  current: Session | null = null,
  accounts: AccountLimits[] = [],
) {
  return buildPaletteEntries({ sessions, current, accounts, verbs, translate });
}

function entryNamed(entries: PaletteEntry[], label: string) {
  return entries.find((entry) => entry.label === label);
}

function press(overrides: Partial<PalettePress> = {}): PalettePress {
  return {
    key: "k",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    ...overrides,
  };
}

const claudeCurrent = session({ name: "alpha", agent: "claude", account: "perso" });

describe("buildPaletteEntries", () => {
  it("lists the app actions first, then sessions, settings and daemon verbs", () => {
    const groups = entriesFor([session()], [overview]).map((entry) => entry.group);
    expect(groups).toEqual([
      "actions",
      "actions",
      "actions",
      "actions",
      "sessions",
      ...settingsSections.map(() => "settings"),
      "commands",
    ]);
  });

  it("puts the copy of the terminal command first when a session is current", () => {
    const entries = entriesFor([claudeCurrent], [], claudeCurrent);
    expect(entries[0]).toMatchObject({
      group: "current",
      label: "Copy the terminal command",
      command: { kind: "copy", text: terminalCommand },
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
    expect(labels).toEqual(["New session", "Reconnect", "Focus mode", "Toggle panel"]);
  });

  it("adds no note to the actions", () => {
    expect(entriesFor().every((entry) => entry.note === null)).toBe(true);
  });

  it("selects a session by its name, with its task as detail", () => {
    expect(
      entriesFor([session({ task: "Inventory" })]).find((entry) => entry.group === "sessions"),
    ).toMatchObject({
      label: "alpha",
      detail: "Inventory",
      command: { kind: "select", name: "alpha" },
    });
  });

  it("marks a session with its project initials and its status when running", () => {
    const [running] = entriesFor([
      session({ name: "synchro", project: "roblox-studio", status: "running" }),
    ]).filter((entry) => entry.group === "sessions");
    expect(running).toMatchObject({ badge: "RS", statusLabel: "Running" });
  });

  it("shows no status for a session that is not running", () => {
    const [paused] = entriesFor([session({ status: "paused" })]).filter(
      (entry) => entry.group === "sessions",
    );
    expect(paused?.statusLabel).toBeNull();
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
        badge: "T",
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
    expect(filterPaletteEntries(entries, "")).toEqual(entries);
  });

  it("narrows the palette to the entries that match", () => {
    expect(filterPaletteEntries(entries, "beta").map((entry) => entry.label)).toEqual(["beta"]);
  });

  it("keeps the palette order between equally good matches", () => {
    const labels = filterPaletteEntries(entries, "session").map((entry) => entry.label);
    expect(labels).toEqual(["New session", "session overview", "session accounts"]);
  });

  it("puts a closer match before a looser one", () => {
    const labels = filterPaletteEntries(entries, "acc").map((entry) => entry.label);
    expect(labels).toEqual(["session accounts", "Providers and accounts"]);
  });

  it("finds an entry through its subtitle when the label does not match", () => {
    const withTask = entriesFor(
      [session({ name: "alpha" }), session({ name: "gamma", task: "Suivie sur Telegram" })],
      [overview, accounts],
    );
    const labels = filterPaletteEntries(withTask, "tele").map((entry) => entry.label);
    expect(labels).toContain("gamma");
    expect(labels).not.toContain("alpha");
  });

  it("returns nothing when no entry matches", () => {
    expect(filterPaletteEntries(entries, "zzz")).toEqual<PaletteEntry[]>([]);
  });
});

describe("settings group", () => {
  const settingsEntries = () =>
    entriesFor([session()], [overview]).filter((entry) => entry.group === "settings");

  it("lists one entry per settings section, in the sidebar order", () => {
    expect(settingsEntries().map((entry) => entry.command)).toEqual(
      settingsSections.map((section) => ({ kind: "settings", section })),
    );
  });

  it("names each entry with the section label and no invented subtitle", () => {
    const mcp = settingsEntries().find(
      (entry) => entry.command.kind === "settings" && entry.command.section === "mcp",
    );
    expect(mcp).toMatchObject({ label: "MCP servers", detail: "", badge: null, note: null });
  });

  it("is found by a query on its section name", () => {
    const labels = filterPaletteEntries(settingsEntries(), "mcp").map((entry) => entry.label);
    expect(labels).toEqual(["MCP servers"]);
  });
});

describe("paletteKeyAction", () => {
  it("moves the active option with the arrows", () => {
    expect(paletteKeyAction({ key: "ArrowDown", isComposing: false })).toBe(1);
    expect(paletteKeyAction({ key: "ArrowUp", isComposing: false })).toBe(-1);
  });

  it("jumps to the first and last option on Home and End", () => {
    expect(paletteKeyAction({ key: "Home", isComposing: false })).toBe("first");
    expect(paletteKeyAction({ key: "End", isComposing: false })).toBe("last");
  });

  it("chooses the active option on Enter", () => {
    expect(paletteKeyAction({ key: "Enter", isComposing: false })).toBe("choose");
  });

  it("ignores Enter while an IME composition is open", () => {
    expect(paletteKeyAction({ key: "Enter", isComposing: true })).toBeNull();
  });

  it("ignores other keys", () => {
    expect(paletteKeyAction({ key: "a", isComposing: false })).toBeNull();
    expect(paletteKeyAction({ key: "Tab", isComposing: false })).toBeNull();
  });
});

describe("isPaletteShortcut", () => {
  it("opens on Control+K outside macOS", () => {
    expect(isPaletteShortcut(press({ ctrlKey: true }), "Linux")).toBe(true);
    expect(isPaletteShortcut(press({ ctrlKey: true, key: "K" }), "Win32")).toBe(true);
  });

  it("opens on Command+K on macOS only", () => {
    expect(isPaletteShortcut(press({ metaKey: true }), "MacIntel")).toBe(true);
    expect(isPaletteShortcut(press({ ctrlKey: true }), "MacIntel")).toBe(false);
    expect(isPaletteShortcut(press({ metaKey: true }), "Linux")).toBe(false);
  });

  it("ignores a repeat, an Alt chord, another key or no modifier", () => {
    expect(isPaletteShortcut(press({ ctrlKey: true, repeat: true }), "Linux")).toBe(false);
    expect(isPaletteShortcut(press({ ctrlKey: true, altKey: true }), "Linux")).toBe(false);
    expect(isPaletteShortcut(press({ ctrlKey: true, key: "j" }), "Linux")).toBe(false);
    expect(isPaletteShortcut(press(), "Linux")).toBe(false);
  });

  it("refuses Shift, so Ctrl+Shift+K belongs to something else", () => {
    expect(isPaletteShortcut(press({ ctrlKey: true, shiftKey: true }), "Linux")).toBe(false);
    expect(isPaletteShortcut(press({ ctrlKey: true, key: "K", shiftKey: true }), "Linux")).toBe(
      false,
    );
    expect(isPaletteShortcut(press({ metaKey: true, shiftKey: true }), "MacIntel")).toBe(false);
  });

  it("refuses both modifiers pressed together", () => {
    expect(isPaletteShortcut(press({ ctrlKey: true, metaKey: true }), "Linux")).toBe(false);
  });
});

function limit(usedPercent: number): AccountLimits["limits"][number] {
  return { window: "weekly", scope: "", usedPercent, resetsAt: "" };
}
