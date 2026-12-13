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
import type { Session } from "./sessions";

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

function entriesFor(
  platform: string,
  sessions: Session[] = [],
  verbs: DaemonVerb[] = [],
  current: Session | null = null,
) {
  return buildPaletteEntries({ sessions, current, verbs, platform, translate });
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

describe("buildPaletteEntries", () => {
  it("lists the app actions first, then sessions, then daemon verbs", () => {
    const groups = entriesFor("Linux", [session()], [overview]).map((entry) => entry.group);
    expect(groups).toEqual(["actions", "actions", "actions", "actions", "sessions", "commands"]);
  });

  it("puts the copy of the terminal command first when a session is current", () => {
    const alpha = session();
    const entries = entriesFor("Linux", [alpha], [], alpha);
    expect(entries[0]).toMatchObject({
      group: "current",
      label: "Copy the terminal command",
      command: { kind: "copy", text: terminalCommand },
    });
    expect(entries.filter((entry) => entry.group === "current")).toHaveLength(1);
  });

  it("adds no current group without a session", () => {
    expect(entriesFor("Linux").some((entry) => entry.group === "current")).toBe(false);
  });

  it("labels each action with its translated copy", () => {
    const labels = entriesFor("Linux")
      .filter((entry) => entry.group === "actions")
      .map((entry) => entry.label);
    expect(labels).toEqual(["New session", "Reconnect", "Focus mode", "Toggle panel"]);
  });

  it("shows the focus shortcut for the platform", () => {
    const focus = (platform: string) =>
      entriesFor(platform).find((entry) => entry.key === "action:toggleFocus")?.shortcut;
    expect(focus("Linux")).toBe("Control+.");
    expect(focus("MacIntel")).toBe("Meta+.");
  });

  it("selects a session by its name, with its task as detail", () => {
    expect(
      entriesFor("Linux", [session({ task: "Inventory" })]).find(
        (entry) => entry.group === "sessions",
      ),
    ).toMatchObject({
      label: "alpha",
      detail: "Inventory",
      command: { kind: "select", name: "alpha" },
    });
  });

  it("marks a session with its project initials and its status when running", () => {
    const [running] = entriesFor("Linux", [
      session({ name: "synchro", project: "roblox-studio", status: "running" }),
    ]).filter((entry) => entry.group === "sessions");
    expect(running).toMatchObject({ badge: "RS", statusLabel: "Running" });
  });

  it("shows no status for a session that is not running", () => {
    const [paused] = entriesFor("Linux", [session({ status: "paused" })]).filter(
      (entry) => entry.group === "sessions",
    );
    expect(paused?.statusLabel).toBeNull();
  });

  it("runs a safe read verb directly", () => {
    expect(entriesFor("Linux", [], [overview])[4]?.command).toEqual({
      kind: "run",
      verb: overview,
    });
  });

  it("only shows the usage of a verb that is not safe to run blind", () => {
    const entry = entriesFor("Linux", [], [accounts])[4];
    expect(entry).toMatchObject({
      label: "session accounts",
      detail: "session accounts --name <name>",
      command: { kind: "usage", verb: accounts },
    });
  });
});

describe("filterPaletteEntries", () => {
  const entries = entriesFor(
    "Linux",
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
    expect(labels).toEqual(["session accounts"]);
  });

  it("returns nothing when no entry matches", () => {
    expect(filterPaletteEntries(entries, "zzz")).toEqual<PaletteEntry[]>([]);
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
