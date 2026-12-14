import { describe, expect, it } from "vitest";
import {
  builtinShortcutIds,
  builtinShortcutTargets,
  commandForPress,
  defaultShortcutOf,
} from "./commandShortcuts";
import { canonicalShortcut } from "./shortcuts";

const press = (
  key: string,
  modifiers: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey", boolean>> = {},
  repeat = false,
) => ({
  key,
  ctrlKey: modifiers.ctrlKey ?? false,
  metaKey: modifiers.metaKey ?? false,
  altKey: false,
  shiftKey: modifiers.shiftKey ?? false,
  repeat,
});

describe("built-in shortcuts", () => {
  it("uses the platform modifier by default", () => {
    expect(defaultShortcutOf("palette", "Linux x86_64")).toBe("Control+K");
    expect(defaultShortcutOf("focus", "Linux x86_64")).toBe("Control+.");
    expect(defaultShortcutOf("palette", "MacIntel")).toBe("Meta+K");
    expect(defaultShortcutOf("focus", "MacIntel")).toBe("Meta+.");
  });

  it("applies overrides and disables an empty one", () => {
    const targets = builtinShortcutTargets("Linux", { palette: "Control+J", focus: "" });
    expect(targets).toEqual([
      { id: "palette", shortcut: "Control+J" },
      { id: "focus", shortcut: null },
    ]);
  });
});

describe("built-in shortcut presses", () => {
  const targets = builtinShortcutTargets("Linux", {});

  it("runs the command bound to a press and ignores the other keys", () => {
    expect(builtinShortcutIds).toEqual(["palette", "focus"]);
    expect(commandForPress(targets, press("k", { ctrlKey: true }))).toBe("palette");
    expect(commandForPress(targets, press(".", { ctrlKey: true }))).toBe("focus");
    expect(commandForPress(targets, press("k"))).toBeUndefined();
  });

  it("ignores a held key so one press runs one command", () => {
    expect(commandForPress(targets, press("k", { ctrlKey: true }, true))).toBeUndefined();
    expect(commandForPress(targets, press(".", { ctrlKey: true }, true))).toBeUndefined();
  });

  it("does not run a command on Escape, which closes overlays instead", () => {
    expect(commandForPress(targets, press("Escape"))).toBeUndefined();
    expect(commandForPress(targets, press("Escape", { ctrlKey: true }))).toBeUndefined();
  });

  it("cannot bind Escape as a shortcut", () => {
    expect(canonicalShortcut("Escape")).toBeNull();
    expect(canonicalShortcut("Control+Escape")).toBeNull();
  });

  it("follows a rebound shortcut and frees the default one", () => {
    const rebound = builtinShortcutTargets("Linux", { palette: "Control+J" });
    expect(commandForPress(rebound, press("j", { ctrlKey: true }))).toBe("palette");
    expect(commandForPress(rebound, press("k", { ctrlKey: true }))).toBeUndefined();
  });
});
