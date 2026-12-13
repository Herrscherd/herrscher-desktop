import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { DaemonVerb } from "./commands";
import {
  buildPaletteEntries,
  filterPaletteEntries,
  type PaletteEntry,
  paletteKeyAction,
} from "./palette";

const translate = translator("en");

const overview: DaemonVerb = { path: ["session", "overview"], help: "", params: [], tool: false };
const accounts: DaemonVerb = {
  path: ["session", "accounts"],
  help: "",
  params: [{ name: "name", help: "", required: true, valueRequired: true }],
  tool: false,
};

function entriesFor(platform: string, sessions: string[] = [], verbs: DaemonVerb[] = []) {
  return buildPaletteEntries({ sessions, verbs, platform, translate });
}

describe("buildPaletteEntries", () => {
  it("lists the app actions first, then sessions, then daemon verbs", () => {
    const groups = entriesFor("Linux", ["alpha"], [overview]).map((entry) => entry.group);
    expect(groups).toEqual(["actions", "actions", "actions", "actions", "sessions", "commands"]);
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

  it("selects a session by its name", () => {
    expect(
      entriesFor("Linux", ["alpha"]).find((entry) => entry.group === "sessions"),
    ).toMatchObject({ label: "alpha", command: { kind: "select", name: "alpha" } });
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
  const entries = entriesFor("Linux", ["alpha", "beta"], [overview, accounts]);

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

describe("saved layouts in the palette", () => {
  it("offers one entry per saved layout that recalls it", () => {
    const entries = buildPaletteEntries({
      sessions: [],
      verbs: [],
      platform: "Linux",
      translate: (key: string) => key,
      layouts: ["Focus", "Review"],
    }).filter((entry) => entry.command.kind === "layout");
    expect(entries.map((entry) => entry.label)).toEqual(["Focus", "Review"]);
    expect(entries[1]?.command).toEqual({ kind: "layout", name: "Review" });
  });
});
